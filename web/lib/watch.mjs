// Reads the watcher's public record straight from the repo, refreshed every 5 minutes.
const RAW = "https://raw.githubusercontent.com/joezzy-web3/Setae/main/data/watch";
const get = async (path) => {
  if (process.env.WATCH_LOCAL_DIR) {  // local preview only; production reads the repo
    const fs = await import("node:fs");
    try { return fs.readFileSync(`${process.env.WATCH_LOCAL_DIR}/${path}`, "utf8"); } catch { return null; }
  }
  try {
    const r = await fetch(`${RAW}/${path}`, { next: { revalidate: 60 } });
    return r.ok ? await r.text() : null;
  } catch { return null; }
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
