---
name: verify-app
description: L.O.O.P. verification gate for Agent Egress Vault.
---
1. Run `node scripts/lint-rules.mjs` and `node examples/sandbox-leak-test.mjs` (both exit 0).
2. Serve `public/` (`python3 -m http.server 8788 -d public`) and inspect with `/browser` at `1440px` and `390px`: zero console/network errors, no horizontal overflow, and simulator toggles between vulnerable leak and `403 EGRESS_BLOCKED`.
