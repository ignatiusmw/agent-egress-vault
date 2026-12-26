---
name: egress-vault
description: Placeholder-swap AI agent egress credential proxy specification.
---
1. Kill-switch first: if `env.KILL_SWITCH === "true"`, return `503` `{ error: "AGENT_HALTED" }`.
2. Policy map: `AEV_PLACEHOLDER_OPENAI` -> `REAL_OPENAI_KEY` (`api.openai.com`), `AEV_PLACEHOLDER_ANTHROPIC` -> `REAL_ANTHROPIC_KEY` (`api.anthropic.com`), `AEV_PLACEHOLDER_GITHUB` -> `REAL_GITHUB_TOKEN` (`api.github.com`).
3. Parse `X-Target-URL`; reject invalid/non-HTTPS with `400`, non-allowlisted host with `403` `{ error: "EGRESS_BLOCKED" }`, or wrong secret-for-domain with `403` `{ error: "CREDENTIAL_DOMAIN_MISMATCH" }`.
4. Swap matched placeholders in forwarded headers/body; scrub any real secret values from response text (`[REDACTED_BY_EGRESS_VAULT]`).
5. Emit 1-line JSON audit log (never log secrets). Export `handleRequest(request, env, fetchImpl = fetch)` for offline testing.
