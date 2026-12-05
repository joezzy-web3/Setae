import fs from "node:fs";
import { compute } from "./lib/features.mjs";
const cases = JSON.parse(fs.readFileSync("web/features_check.json", "utf8"));
const bad = {};
for (const c of cases) {
  const js = compute(c.t0, c.trades, c.dev);
  for (const [k, v] of Object.entries(c.python)) if (Math.abs(Number(js[k]) - Number(v)) > 1e-9) bad[k] = (bad[k] || 0) + 1;
}
console.log(`checked ${cases.length} launches |`, Object.keys(bad).length ? `mismatches: ${JSON.stringify(bad)}` : "ALL MATCH");
process.exit(Object.keys(bad).length ? 1 : 0);
