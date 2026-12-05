// Copies the study's published results into web/data before dev/build (the site never edits them).
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..", "..");
const out = path.resolve(import.meta.dirname, "..", "data");
fs.mkdirSync(out, { recursive: true });
const files = { "data/study/report_card.json": "report_card.json", "data/study/modelsel.json": "modelsel.json",
  "data/study/fresh_result.json": "fresh_result.json", "sas/addresses.json": "addresses.json", "sas/selftest.json": "selftest.json" };
for (const [src, dst] of Object.entries(files)) {
  const p = path.join(root, src);
  if (fs.existsSync(p)) fs.copyFileSync(p, path.join(out, dst));
  else fs.writeFileSync(path.join(out, dst), "null\n");
}
console.log("synced study data into web/data");
