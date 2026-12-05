"use client";
import { useState } from "react";

const REPO = "joezzy-web3/Setae";
const raw = (sha, p) => `https://raw.githubusercontent.com/${REPO}/${sha}/${p}`;
const blob = (sha, p) => `https://github.com/${REPO}/blob/${sha}/${p}`;
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const cut = (h) => (h ? `${h.slice(0, 16)}…${h.slice(-6)}` : "");
const MARK = { ok: "✓", bad: "✗", wait: "…", none: "–" };
const TONE = { ok: "text-ink", bad: "text-stamp", wait: "text-quiet", none: "text-quiet" };

function Step({ s }) {
  return (
    <li className="grid grid-cols-[1.5rem_1fr] gap-2 border-t border-dashed border-line py-3 first:border-t-0">
      <span className={`num text-lg leading-6 ${TONE[s.state]}`} aria-label={s.state}>{MARK[s.state]}</span>
      <div className="min-w-0">
        <p className="text-sm text-ink">{s.title}</p>
        {s.body && <p className="num mt-1 break-all text-xs text-quiet">{s.body}</p>}
        {s.link && <a href={s.link[1]} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-ink">{s.link[0]} ↗</a>}
      </div>
    </li>
  );
}

export default function VerifyRoot({ days, sha, addresses }) {
  const pick = days.find((d) => d.hasRoot) || days[0];
  const [date, setDate] = useState(pick?.date);
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState(null);
  const [tamper, setTamper] = useState(null);
  const [scoresText, setScoresText] = useState(null);
  if (!days.length) return null;

  async function run() {
    setBusy(true); setVerdict(null); setTamper(null); setScoresText(null);
    const out = []; const push = (s) => { out.push(s); setSteps([...out]); };
    const scoresPath = `data/forward/scores/${date}.jsonl`, rootPath = `data/forward/roots/${date}.json`;
    try {
      const { rootOf } = await import("../lib/rootcheck.mjs");
      const r = await fetch(raw(sha, scoresPath));
      if (!r.ok) throw new Error(`scores file not found (${r.status})`);
      const text = await r.text(); setScoresText(text);
      const mine = await rootOf(text);
      push({ state: "ok", title: `Downloaded ${mine.count} scores from GitHub, commit ${sha.slice(0, 7)}`, link: ["The scores file", blob(sha, scoresPath)] });
      push({ state: "ok", title: "Recomputed the Merkle root here, in your browser", body: mine.root });

      const fr = await fetch(raw(sha, rootPath));
      const file = fr.ok ? await fr.json() : null;
      let fileOk = null;
      if (!file) push({ state: "none", title: "No root file yet: this day is still open", body: "The first forward-test run after 00:00 UTC commits the root and puts it on Solana." });
      else {
        fileOk = file.root === mine.root && file.count === mine.count;
        push({ state: fileOk ? "ok" : "bad", title: fileOk ? "Matches the root the forward test committed" : "Does NOT match the committed root file", body: `${file.root} (${file.count} scores)`, link: ["The root file", blob(sha, rootPath)] });
      }

      push({ state: "wait", title: "Reading the record on Solana devnet…" });
      const { readDailyRoot } = await import("../lib/chainroot.mjs");
      let chainOk = null, chainErr = false;
      try {
        const c = await readDailyRoot(date, addresses);
        out.pop();
        if (!c.exists) push({ state: "none", title: "No record on Solana for this day yet", link: ["Where it will be, on Solana Explorer", acct(c.pda)] });
        else {
          const rootMatch = c.data.root === mine.root, countMatch = Number(c.data.count) === mine.count, signerOk = c.signer === addresses.issuer;
          chainOk = rootMatch && countMatch && signerOk;
          push({ state: chainOk ? "ok" : "bad",
            title: chainOk ? "Matches the record on Solana, signed by Setae's issuer" :
              `Solana record differs: ${[!rootMatch && "root", !countMatch && "count", !signerOk && "signer"].filter(Boolean).join(", ")}`,
            body: `${c.data.root} (${c.data.count} scores)`, link: ["The record on Solana Explorer", acct(c.pda)] });
        }
      } catch (e) {
        chainErr = true; out.pop(); push({ state: "bad", title: "Could not reach Solana devnet from this browser", body: String(e?.message || e).slice(0, 140) });
      }
      setVerdict(fileOk === false || chainOk === false ? "bad" : chainOk ? "ok" : chainErr && fileOk ? "offline" : "partial");
    } catch (e) {
      push({ state: "bad", title: "Could not finish", body: String(e?.message || e).slice(0, 160) });
      setVerdict("bad");
    }
    setBusy(false);
  }

  async function tryTamper() {
    const { rootOf } = await import("../lib/rootcheck.mjs");
    const lines = scoresText.split("\n").filter((l) => l.trim());
    const rec = JSON.parse(lines[0]);
    lines[0] = lines[0].replace(`"t0": ${rec.t0}`, `"t0": ${rec.t0 + 60}`);
    const t = await rootOf(lines.join("\n"));
    setTamper({ name: rec.mint, root: t.root });
  }

  const original = steps.find((s) => s.title.startsWith("Recomputed"))?.body;
  return (
    <div className="sheet mt-6 p-6">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1">
          <span className="label">Day (UTC)</span>
          <select value={date} onChange={(e) => { setDate(e.target.value); setSteps([]); setVerdict(null); setTamper(null); }}
            className="num border border-line bg-surface px-3 py-2 text-sm">
            {days.map((d) => <option key={d.date} value={d.date}>{d.date} · {d.scored} scores{d.hasRoot ? "" : " · open"}</option>)}
          </select>
        </label>
        <button type="button" onClick={run} disabled={busy}
          className="border border-ink bg-ink px-4 py-2 text-sm shadow-[2px_2px_0_var(--border)] disabled:opacity-60" style={{ color: "var(--surface)" }}>
          {busy ? "Checking…" : "Verify in my browser"}
        </button>
      </div>
      <p className="mt-3 text-xs text-quiet">Your browser downloads the day's scores from GitHub, hashes every score itself, rebuilds the root, and reads the record from Solana devnet. Setae's server is not involved.</p>
      {steps.length > 0 && <ol className="mt-4">{steps.map((s, i) => <Step key={i} s={s} />)}</ol>}
      {verdict && (
        <p className={`mt-3 text-sm ${verdict === "bad" ? "text-stamp" : "text-ink"}`}>
          {verdict === "ok" && <span className="stamp solid mr-2">Verified</span>}
          {verdict === "ok" ? "Every score of this day is exactly what was committed on Solana before those launches reached day 2."
            : verdict === "partial" ? "The scores match everything committed so far; the Solana record appears once the day closes."
            : verdict === "offline" ? "The scores match the committed file. Solana devnet did not answer this browser: press Verify again, or open the Explorer link."
            : "Something does not match. Please open an issue on GitHub."}
        </p>
      )}
      {verdict && scoresText && !tamper && (
        <button type="button" onClick={tryTamper} className="mt-4 border border-line bg-surface px-3 py-2 text-sm hover:border-ink">
          Try tampering: move one launch's start time by 1 minute
        </button>
      )}
      {tamper && (
        <div className="mt-4 border-t border-dashed border-line pt-3 text-sm">
          <p className="text-quiet">Moved the start time of <span className="num text-ink">{cut(tamper.name)}</span> by 60 seconds and recomputed:</p>
          <p className="num mt-1 break-all text-stamp">{tamper.root}</p>
          <p className="mt-1 text-quiet">A different root{original ? <> from <span className="num">{cut(original)}</span></> : ""}: one changed score, launch time or feature, and the day no longer matches Solana.</p>
        </div>
      )}
    </div>
  );
}
