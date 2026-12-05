// Checks the website scorer against Python on every dev-set launch.
import fs from "node:fs";
import { score, volumeScore } from "./lib/score.mjs";
const model = JSON.parse(fs.readFileSync("web/model.json", "utf8"));
const check = JSON.parse(fs.readFileSync("web/model_check.json", "utf8"));
let worst = 0, worstVol = 0;
check.rows.forEach((r, i) => {
  worst = Math.max(worst, Math.abs(score(model, r) - check.python_score[i]));
  worstVol = Math.max(worstVol, Math.abs(volumeScore(model, r.vol_usd) - check.python_vol_score[i]));
});
const ok = worst < 1e-9 && worstVol < 1e-9;
console.log(`checked ${check.rows.length} launches | largest difference: model ${worst.toExponential(2)}, volume ${worstVol.toExponential(2)} | ${ok ? "ALL MATCH" : "MISMATCH"}`);
process.exit(ok ? 0 : 1);
