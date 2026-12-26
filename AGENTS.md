# AGENTS.md — Agent Egress Vault
Build a $0 placeholder-swap egress credential proxy (Cloudflare Worker) + single-file vanilla landing page (`public/index.html`) for the 48-Hour Agent Blast-Radius Audit.

## Invariants
- $0 / no-CC stack: Cloudflare Workers + Pages, GitHub, Stripe Payment Links, vanilla HTML5/CSS3/ES6+ JS (zero frameworks, zero build steps).
- Real secrets NEVER enter sandbox `process.env`, git, or HTTP responses. Sandboxes use `AEV_PLACEHOLDER_*` tokens swapped on the wire strictly for `trustedDomains`.
- Fail-closed: non-allowlisted hosts MUST return `403` and log `EGRESS_BLOCKED`.
- High-craft single-file UI with interactive prompt-injection simulator; choose a cohesive palette freely.

## Files & Routing
- Scope: `GOALS.md` | Tasks: `PLAN.md` | Proxy spec: `.agents/skills/egress-vault/SKILL.md` | Verify: `.agents/skills/verify-app/SKILL.md` | Linter: `scripts/lint-rules.mjs`
- `@architect` Gemini 4 Carbon | `@logic` Gemini 4 Neon | `@ui` Gemini 4 Hydrogen | `@chore` Gemini 3.5 Flash-Lite

## L.O.O.P. Gate
Done only when `node scripts/lint-rules.mjs`, `node examples/sandbox-leak-test.mjs`, and `/browser` (1440px + 390px) all pass.
