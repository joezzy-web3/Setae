// Copies the study's published results into web/data before dev/build (the site never edits them).
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..", "..");
const out = path.resolve(import.meta.dirname, "..", "data");
fs.mkdirSync(out, { recursive: true });
const files = { "data/study/report_card.json": "report_card.json", "data/study/modelsel.json": "modelsel.json",
  "data/study/fresh_result.json": "fresh_result.json", "sas/addresses.json": "addresses.json", "sas/selftest.json": "selftest.json",
  "data/watch/rules.json": "watch_rules.json",
  "data/peg/rules.json": "peg_rules.json", "data/peg/assets.json": "peg_assets.json",
  "data/paper/rules.json": "paper_rules.json", "model_b.json": "model_b.json" };
for (const [src, dst] of Object.entries(files)) {
  const p = path.join(root, src);
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(out, dst));
  else fs.writeFileSync(path.join(out, dst), "null\n");
}
// Training table as JSON for the token page (similar launches and percentiles).
const csv = path.join(root, "data/study/train_dev.csv");
if (fs.existsSync(csv)) {
  const [head, ...lines] = fs.readFileSync(csv, "utf8").trim().split(/\r?\n/);
  const cols = head.split(",").map((c) => c.trim());
  const rows = lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], cols[i] === "mint" ? v : Number(v)])));
  fs.writeFileSync(path.join(out, "train_dev.json"), JSON.stringify(rows));
} else fs.writeFileSync(path.join(out, "train_dev.json"), "[]\n");
console.log("synced study data into web/data");
