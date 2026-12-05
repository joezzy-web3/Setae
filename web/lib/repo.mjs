// Reads the public record from the repo at its latest commit.
// raw.githubusercontent.com caches a branch URL for 5 minutes (and ignores ?query), so a page
// could show data several runs old. We ask GitHub which commit main is at (not cached, ~200 bytes),
// then read files at that exact commit: that URL never changes, so it is always the newest data.
const REPO = "joezzy-web3/Setae";
export async function headSha() {
  try {
    const r = await fetch(`https://github.com/${REPO}.git/info/refs?service=git-upload-pack`, { next: { revalidate: 30 } });
    if (!r.ok) return null;
    const m = (await r.text()).match(/([0-9a-f]{40}) refs\/heads\/main/);
    return m ? m[1] : null;
  } catch { return null; }
}
export async function repoText(path) {
  const sha = await headSha();
  const url = `https://raw.githubusercontent.com/${REPO}/${sha || "main"}/${path}`;
  try {
    const r = await fetch(url, sha ? { next: { revalidate: 3600 } } : { next: { revalidate: 60 } });
    return r.ok ? await r.text() : null;
  } catch { return null; }
}
