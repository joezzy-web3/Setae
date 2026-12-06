"use client";
import { useMemo, useState } from "react";

const PADS = { "pump-fun": "pump.fun", pumpswap: "PumpSwap", "meteora-dbc": "Meteora DBC", "meteora-damm-v2": "Meteora DAMM v2",
  "bags-fm": "Bags", "raydium-launchlab": "Raydium LaunchLab", raydium: "Raydium", stonkfun: "stonk.fun" };
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(5, 16) + " UTC";
const SORTS = { newest: ["Newest", (a, b) => b.at - a.at], high: ["Highest score", (a, b) => b.s - a.s],
  low: ["Lowest score", (a, b) => a.s - b.s], busy: ["Most trades", (a, b) => b.t - a.t] };
const OUT = { all: "All", yes: "Still trading", no: "Stopped", wait: "Not graded yet" };
const PAGE = 20;

function Chip({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`num cursor-pointer border border-[var(--text)] px-3 py-1 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${on ? "bg-[var(--text)]" : "bg-surface hover:-translate-y-px"}`}
      style={on ? { color: "var(--surface)" } : undefined}>{children}</button>
  );
}

export default function ScoredLaunches({ launches }) {
  const [q, setQ] = useState(""), [out, setOut] = useState("all"), [pad, setPad] = useState("all"), [sort, setSort] = useState("newest"), [shown, setShown] = useState(PAGE);
  const pads = useMemo(() => [...new Set(launches.map((l) => l.d))].filter(Boolean).sort((a, b) => launches.filter((l) => l.d === b).length - launches.filter((l) => l.d === a).length), [launches]);
  const match = (l, o) => (o === "all" || (o === "wait" ? l.g == null : o === "yes" ? l.g === 1 : l.g === 0))
    && (pad === "all" || l.d === pad)
    && (!q || (l.n || "").toLowerCase().includes(q.toLowerCase()) || l.m.toLowerCase().startsWith(q.toLowerCase()));
  const rows = useMemo(() => launches.filter((l) => match(l, out)).sort(SORTS[sort][1]), [launches, q, out, pad, sort]); // eslint-disable-line react-hooks/exhaustive-deps
  const reset = (fn) => (v) => { fn(v); setShown(PAGE); };
  const field = "num border border-[var(--text)] bg-surface px-2 py-1 text-xs text-ink";

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {Object.entries(OUT).map(([k, label]) => <Chip key={k} on={out === k} onClick={() => reset(setOut)(k)}>{label} {launches.filter((l) => match(l, k)).length}</Chip>)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Search name or address" aria-label="Search launches" className={`${field} w-full sm:w-56`} />
        <select value={pad} onChange={(e) => reset(setPad)(e.target.value)} aria-label="Launchpad" className={`${field} cursor-pointer`}>
          <option value="all">All launchpads</option>
          {pads.map((p) => <option key={p} value={p}>{PADS[p] || p}</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort" className={`${field} cursor-pointer sm:ml-auto`}>
          {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
      </div>
      <div className="sheet mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead><tr className="text-left">{["Token", "Launchpad", "Model", "Trades · wallets", "Scored", "Day 2"].map((h, i) => <th key={h} className={`label px-4 py-3 font-normal ${i === 2 || i === 3 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.length ? rows.slice(0, shown).map((l) => (
            <tr key={l.m} className="border-t border-dashed border-line">
              <td className="px-4 py-2"><a href={`/token/${l.m}`} className="text-ink">{l.n || `${l.m.slice(0, 4)}…${l.m.slice(-4)}`}</a>{l.f ? <span className="stamp solid ml-2 !text-[10px]">Flagged</span> : null}</td>
              <td className="px-4 py-2 text-quiet">{PADS[l.d] || l.d}</td>
              <td className="num px-4 py-2 text-right">{Math.round(l.s * 100)}%</td>
              <td className="num px-4 py-2 text-right text-quiet">{l.t} · {l.w}</td>
              <td className="num px-4 py-2 text-quiet">{when(l.at)}</td>
              <td className={`num px-4 py-2 ${l.g === 1 ? "text-blueink" : l.g === 0 ? "text-stamp" : "text-quiet"}`}>{l.g === 1 ? "Still trading" : l.g === 0 ? "Stopped" : "Pending"}</td>
            </tr>)) : <tr><td colSpan={6} className="px-4 py-6 text-quiet">No launches match.</td></tr>}</tbody>
        </table>
      </div>
      {rows.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="num mt-3 cursor-pointer border border-[var(--text)] bg-surface px-4 py-2 text-xs shadow-[3px_3px_0_var(--text)] hover:-translate-y-px">
          Show {Math.min(PAGE, rows.length - shown)} more of {rows.length - shown}
        </button>
      )}
    </>
  );
}
