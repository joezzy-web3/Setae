// Checks the website scorer against every forward-test score committed so far (all days).
// Run from the repository root: node web/forward_parity.mjs
import fs from "node:fs";
import { score, volumeScore } from "./lib/score.mjs";
const model = JSON.parse(fs.readFileSync("web/model.json", "utf8"));
const dir = "data/forward/scores";
let n = 0, worst = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl")).sort()) {
  const rows = fs.readFileSync(`${dir}/${f}`, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  for (const r of rows) {
    const d = Math.max(Math.abs(Math.round(score(model, r.features) * 1e6) / 1e6 - r.score),
      Math.abs(Math.round(volumeScore(model, r.features.vol_usd) * 1e6) / 1e6 - r.vol_score));
    worst = Math.max(worst, d); n++;
  }
  console.log(`${f}: ${rows.length} scores`);
}
const ok = worst < 1e-6;
console.log(`checked ${n} forward scores | largest difference ${worst} | ${ok ? "ALL MATCH" : "MISMATCH"}`);
process.exit(ok ? 0 : 1);
