# GOALS.md — Agent Egress Vault
1. `worker/egress-proxy.js`: Placeholder-swap proxy (`AEV_PLACEHOLDER_*` -> Worker secret), strict `trustedDomains`, response secret-scrubber, JSON audit log, global `KILL_SWITCH`.
2. `examples/sandbox-leak-test.mjs`: Offline Node test asserting (a) allowlisted swap works, (b) `evil.example.com` exfil returns `403`, (c) `KILL_SWITCH=true` returns `503`.
3. `public/index.html`: Single-file vanilla Cloudflare Pages site with interactive prompt-injection vs. vault simulator + $3,500 48-Hour Blast-Radius Audit Stripe Payment Link CTA.
4. 72h Validation: Go >= 30 stars or >= 3 diagnostic calls; Kill < 10 stars and 0 leads.
