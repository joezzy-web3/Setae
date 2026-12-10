// Checks the site's Model B (web/lib/modelb.mjs) against Python's model_b.py on every forward record.
// Usage, from the repo root:
//   python3 -c "import json,glob,model_b; print(json.dumps({json.loads(l)['mint']: model_b.rug_risk(json.loads(l)) for f in glob.glob('data/forward/scores/*.jsonl') for l in open(f)}))" > /tmp/mb_py.json
//   node web/modelb_parity.mjs /tmp/mb_py.json
import fs from "node:fs";
import { rugRiskWith } from "./lib/modelb_core.mjs";
const W = JSON.parse(fs.readFileSync("model_b.json", "utf8"));
const py = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let worst = 0, n = 0;
for (const f of fs.readdirSync("data/forward/scores").sort()) {
  for (const line of fs.readFileSync(`data/forward/scores/${f}`, "utf8").split("\n")) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    const js = rugRiskWith(W, { launchDex: r.launch_dex, features: r.features, tradesComplete: r.trades_complete, score: r.score });
    worst = Math.max(worst, Math.abs(js - py[r.mint])); n++;
  }
}
console.log(`checked ${n} records | largest difference ${worst.toExponential(2)} | ${worst < 1e-9 ? "ALL MATCH" : "MISMATCH"}`);
