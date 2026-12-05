// Reads the peg watch's public record from the repo at its latest commit.
import { repoText } from "./repo.mjs";
const get = async (path) => {
  if (process.env.PEG_LOCAL_DIR) {  // local preview only
    const fs = await import("node:fs");
    try { return fs.readFileSync(`${process.env.PEG_LOCAL_DIR}/${path}`, "utf8"); } catch { return null; }
  }
  return repoText(`data/peg/${path}`);
};
const parse = (t, d) => { try { return t ? JSON.parse(t) : d; } catch { return d; } };
export async function pegData() {
  const [latest, state, inc] = await Promise.all([get("latest.json"), get("state.json"), get("incidents.jsonl")]);
  const incidents = (inc || "").split("\n").filter(Boolean).map((l) => parse(l, null)).filter(Boolean).sort((a, b) => b.at - a.at);
  return { latest: parse(latest, { assets: {} }), state: parse(state, {}), incidents };
}
