import { existsSync, readFileSync } from "node:fs";
const req = ["AGENTS.md","GOALS.md","PLAN.md","wrangler.toml","worker/egress-proxy.js","public/index.html","examples/sandbox-leak-test.mjs"];
const bad = [/\bsk-[A-Za-z0-9]{20,}\b/, /\bghp_[A-Za-z0-9]{20,}\b/, /\bAKIA[0-9A-Z]{16}\b/];
let err = 0;
for (const f of req) if (!existsSync(f)) { console.error("Missing:", f); err = 1; }
for (const f of ["worker/egress-proxy.js","public/index.html","examples/sandbox-leak-test.mjs"]) {
  if (!existsSync(f)) continue;
  const s = readFileSync(f, "utf8");
  for (const r of bad) if (r.test(s)) { console.error("Secret leak in:", f); err = 1; }
}
if (existsSync("worker/egress-proxy.js")) {
  const w = readFileSync("worker/egress-proxy.js", "utf8");
  for (const k of ["KILL_SWITCH","trustedDomains","403","EGRESS_BLOCKED"])
    if (!w.includes(k)) { console.error("Missing guard:", k); err = 1; }
}
process.exit(err);
