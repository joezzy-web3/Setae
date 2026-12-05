// Reads the watcher's public record from the repo at its latest commit.
import { repoText } from "./repo.mjs";
const get = async (path) => {
  if (process.env.WATCH_LOCAL_DIR) {  // local preview only; production reads the repo
    const fs = await import("node:fs");
    try { return fs.readFileSync(`${process.env.WATCH_LOCAL_DIR}/${path}`, "utf8"); } catch { return null; }
  }
  return repoText(`data/watch/${path}`);
};
export async function watchData() {
  const [stateText, incText] = await Promise.all([get("state.json"), get("incidents.jsonl")]);
  const ok = stateText != null && incText != null;
  let state = {};
  try { state = stateText ? JSON.parse(stateText) : {}; } catch { state = {}; }
  const incidents = (incText || "").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter(Boolean).sort((a, b) => b.at - a.at);
  return { state, incidents, ok };
}
