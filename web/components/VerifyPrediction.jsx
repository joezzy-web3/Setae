"use client";
import { useState } from "react";

const REPO = "joezzy-web3/Setae";
const raw = (sha, p) => `https://raw.githubusercontent.com/${REPO}/${sha}/${p}`;
const blob = (sha, p) => `https://github.com/${REPO}/blob/${sha}/${p}`;
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const short = (h) => (h ? `${h.slice(0, 10)}…` : "");
const MARK = { ok: "✓", bad: "✗", wait: "…", none: "–" };
const TONE = { ok: "text-ink", bad: "text-stamp", wait: "text-quiet", none: "text-quiet" };

function Step({ s }) {
  return (
    <li className="grid grid-cols-[1.5rem_1fr] gap-2 border-t border-dashed border-line py-3 first:border-t-0">
      <span className={`num text-lg leading-6 ${TONE[s.state]}`} aria-label={s.state}>{MARK[s.state]}</span>
      <div className="min-w-0">
        <p className="text-sm text-ink">{s.title}</p>
        {s.body && <p className="num mt-1 break-all text-xs text-quiet">{s.body}</p>}
        {s.path && (
          <ol className="num mt-2 grid gap-1 text-xs text-quiet">
            {s.path.map((p, i) => <li key={i}>level {i + 1}: {p.side === "promoted" ? "no partner, moves up unchanged" : `${p.side === "left" ? "partner on the left" : "partner on the right"} ${short(p.hash)}`}</li>)}
          </ol>
        )}
        {s.link && <a href={s.link[1]} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-ink">{s.link[0]} ↗</a>}
      </div>
    </li>
  );
}

export default function VerifyPrediction({ mint, date, sha, addresses }) {
  const [steps, setSteps] = useState([]);
  const [busy, setBusy] = useState(false);
  const [verdict, setVerdict] = useState(null);

  async function run() {
    setBusy(true); setVerdict(null);
    const out = []; const push = (s) => { out.push(s); setSteps([...out]); };
    const scoresPath = `data/forward/scores/${date}.jsonl`, rootPath = `data/forward/roots/${date}.json`;
    try {
      const { proofOf, foldProof } = await import("../lib/rootcheck.mjs");
      const r = await fetch(raw(sha, scoresPath));
      if (!r.ok) throw new Error(`scores file not found (${r.status})`);
      const p = await proofOf(await r.text(), mint);
      if (!p) throw new Error("this launch is not in that day's scores");
      push({ state: "ok", title: `Found this prediction among ${p.count} scores of ${date}`, link: ["The scores file", blob(sha, scoresPath)] });
      push({ state: "ok", title: "Rebuilt its leaf: the hash of everything the prediction said", body: `${p.leafText.slice(0, 96)}… → ${p.leaf}` });
      const folded = await foldProof(p.leaf, p.path);
      push({ state: folded === p.root ? "ok" : "bad", title: `Climbed ${p.path.length} levels of the Merkle tree to the day's root`, path: p.path, body: `root ${p.root}` });

      const fr = await fetch(raw(sha, rootPath));
      const file = fr.ok ? await fr.json() : null;
      let fileOk = null;
      if (!file) push({ state: "none", title: "The day's root is not committed yet", body: "The first forward-test run after 00:00 UTC commits it and puts it on Solana." });
      else {
        fileOk = file.root === p.root;
        push({ state: fileOk ? "ok" : "bad", title: fileOk ? "Same root the forward test committed" : "Does NOT match the committed root file", body: file.root, link: ["The root file", blob(sha, rootPath)] });
      }

      push({ state: "wait", title: "Reading the record on Solana devnet…" });
      const { readDailyRoot } = await import("../lib/chainroot.mjs");
      let chainOk = null, chainErr = false;
      try {
        const c = await readDailyRoot(date, addresses);
        out.pop();
        if (!c.exists) push({ state: "none", title: "No record on Solana for this day yet", link: ["Where it will be, on Solana Explorer", acct(c.pda)] });
        else {
          chainOk = c.data.root === p.root && c.signer === addresses.issuer;
          push({ state: chainOk ? "ok" : "bad", title: chainOk ? "Same root as the record on Solana, signed by Setae's issuer" : "The Solana record differs",
            body: c.data.root, link: ["The record on Solana Explorer", acct(c.pda)] });
        }
      } catch (e) { chainErr = true; out.pop(); push({ state: "bad", title: "Could not reach Solana devnet from this browser", body: String(e?.message || e).slice(0, 140) }); }
      setVerdict(folded !== p.root || fileOk === false || chainOk === false ? "bad" : chainOk ? "ok" : chainErr && fileOk ? "offline" : "partial");
    } catch (e) {
      push({ state: "bad", title: "Could not finish", body: String(e?.message || e).slice(0, 160) }); setVerdict("bad");
    }
    setBusy(false);
  }

  return (
    <div className="mt-5">
      <button type="button" onClick={run} disabled={busy}
        className="border border-ink bg-ink px-4 py-2 text-sm shadow-[2px_2px_0_var(--border)] disabled:opacity-60" style={{ color: "var(--surface)" }}>
        {busy ? "Checking…" : "Verify this prediction"}
      </button>
      <p className="mt-2 text-xs text-quiet">Your browser rebuilds this one prediction, proves it sits inside the day's Merkle root, and checks that root on Solana. Setae&apos;s server is not involved.</p>
      {steps.length > 0 && <ol className="mt-4">{steps.map((s, i) => <Step key={i} s={s} />)}</ol>}
      {verdict && (
        <p className={`mt-3 text-sm ${verdict === "bad" ? "text-stamp" : "text-ink"}`}>
          {verdict === "ok" && <span className="stamp solid mr-2">Verified</span>}
          {verdict === "ok" ? "This prediction is exactly what was committed on Solana before the launch reached day 2."
            : verdict === "partial" ? "The prediction is in the day's scores; the Solana record appears once the day closes."
            : verdict === "offline" ? "The proof checks out against the committed root. Solana devnet did not answer this browser: try again, or open the Explorer link."
            : "Something does not match. Please open an issue on GitHub."}
        </p>
      )}
    </div>
  );
}
