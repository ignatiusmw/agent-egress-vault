# Agent Egress Vault

A **$0 placeholder-swap egress credential proxy** (Cloudflare Worker) and **single-file vanilla landing page** (`public/index.html`) with an interactive prompt-injection vs. egress-vault simulator.

Real API keys never enter AI agent sandboxes, `process.env`, git, or HTTP responses. Sandboxes hold inert `AEV_PLACEHOLDER_*` tokens that are swapped on the wire strictly for `trustedDomains`, scrubbed from upstream responses, and gated by an instant global `KILL_SWITCH`.

## Architecture

```mermaid
flowchart LR
  S["AI Agent Sandbox\n(AEV_PLACEHOLDER_OPENAI)"] -->|"X-Target-URL + Placeholder"| W["Cloudflare Worker\nworker/egress-proxy.js"]
  W -->|"KILL_SWITCH == 'true'"| H["503 AGENT_HALTED"]
  W -->|"Host not in trustedDomains\n(e.g. evil.example.com)"| B["403 EGRESS_BLOCKED"]
  W -->|"Wrong placeholder for host"| M["403 CREDENTIAL_DOMAIN_MISMATCH"]
  W -->|"HTTPS + Allowlisted Host\nSwap Placeholder -> Worker Secret"| U["Upstream API\napi.openai.com / api.anthropic.com / api.github.com"]
  U -->|"Scrub Real Secrets\n[REDACTED_BY_EGRESS_VAULT]"| S
```

## Policy Map

| Sandbox Placeholder | Worker Secret | Allowed Host (`trustedDomains`) |
| --- | --- | --- |
| `AEV_PLACEHOLDER_OPENAI` | `REAL_OPENAI_KEY` | `api.openai.com` |
| `AEV_PLACEHOLDER_ANTHROPIC` | `REAL_ANTHROPIC_KEY` | `api.anthropic.com` |
| `AEV_PLACEHOLDER_GITHUB` | `REAL_GITHUB_TOKEN` | `api.github.com` |

## Local Verification (L.O.O.P. Gate)

```bash
# 1. Static secret-leak & guard check
node scripts/lint-rules.mjs

# 2. Offline Worker proxy tests (allowlisted swap, response scrub, 403 exfil, 503 kill-switch, 403 domain mismatch)
node examples/sandbox-leak-test.mjs

# 3. Preview landing page & interactive simulator locally
python3 -m http.server 8788 -d public
```

## Deploy to Cloudflare ($0 Free Tier)

1. **Authenticate Wrangler** (free Cloudflare account, no credit card required for Workers & Pages free tier):
   ```bash
   npx wrangler login
   ```
2. **Set Worker Secrets** (stored encrypted in Cloudflare, never in `wrangler.toml` or git):
   ```bash
   npx wrangler secret put REAL_OPENAI_KEY
   npx wrangler secret put REAL_ANTHROPIC_KEY
   npx wrangler secret put REAL_GITHUB_TOKEN
   ```
3. **Deploy the Egress Proxy Worker**:
   ```bash
   npx wrangler deploy
   ```
4. **Deploy the Landing Page to Cloudflare Pages**:
   ```bash
   npx wrangler pages deploy public --project-name agent-egress-vault
   ```
5. **Emergency Kill Switch**:
   Set `KILL_SWITCH = "true"` in `wrangler.toml` (or via Cloudflare dashboard / `wrangler secret put KILL_SWITCH`) and redeploy to immediately halt all outbound agent requests with `503 AGENT_HALTED`.
