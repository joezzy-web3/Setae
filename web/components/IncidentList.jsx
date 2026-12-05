"use client";
import { useMemo, useState } from "react";
import IncidentCard, { amountOf, shareOf } from "./IncidentCard";

const num = (s) => Number(String(s || "").replace(/[^0-9.]/g, "")) || 0;
const SORTS = {
  newest: ["Newest first", (a, b) => b.at - a.at],
  oldest: ["Oldest first", (a, b) => a.at - b.at],
  amount: ["Biggest amount", (a, b) => num(amountOf(b)) - num(amountOf(a))],
  share: ["Biggest share", (a, b) => num(shareOf(b)) - num(shareOf(a))],
  score: ["Highest score at minute 30", (a, b) => num(b.facts.setae_score_at_minute_30) - num(a.facts.setae_score_at_minute_30)],
  fastest: ["Fastest after launch", (a, b) => num(a.facts.hours_after_launch) - num(b.facts.hours_after_launch)],
  name: ["Token name A–Z", (a, b) => a.facts.token.localeCompare(b.facts.token)],
};
const KINDS = [["all", "All"], ["liquidity_pulled", "Liquidity pulled"], ["dev_sold", "Developer sold"], ["linked_sold", "Dev-linked wallets sold"]];
const PAGES = [5, 10, 25, 0];
const control = "sheet bg-surface px-3 py-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-stamp";

export default function IncidentList({ incidents, chains }) {
  const [sort, setSort] = useState("newest");
  const [kind, setKind] = useState("all");
  const [q, setQ] = useState("");
  const [per, setPer] = useState(5);
  const [shown, setShown] = useState(5);
  const [openSet, setOpenSet] = useState(() => new Set());

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return incidents
      .filter((x) => kind === "all" || x.kind === kind)
      .filter((x) => !t || x.facts.token.toLowerCase().includes(t) || x.mint.toLowerCase().includes(t))
      .sort(SORTS[sort][1]);
  }, [incidents, sort, kind, q]);
  const count = (k) => (k === "all" ? incidents.length : incidents.filter((x) => x.kind === k).length);
  const visible = per === 0 ? list : list.slice(0, shown);
  const reset = (fn) => (v) => { fn(v); setShown(per || list.length); };
  const allOpen = visible.length > 0 && visible.every((x) => openSet.has(x.report_hash));

  if (!incidents.length) return <div className="sheet p-6 text-quiet">No incidents yet. The watcher checks every hour; when one happens it shows up here, with its numbers and its Solana record.</div>;
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by incident type">
        {KINDS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => reset(setKind)(k)} aria-pressed={kind === k}
            className={`border px-3 py-1.5 text-sm transition-colors ${kind === k ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink"}`}>
            {label} <span className="num opacity-70">{count(k)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1"><span className="label">Search</span>
          <input value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Token name or address" className={`${control} num placeholder:text-quiet`} spellCheck="false" />
        </label>
        <label className="flex flex-col gap-1"><span className="label">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={control}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1"><span className="label">Show</span>
          <select value={per} onChange={(e) => { const v = Number(e.target.value); setPer(v); setShown(v || list.length); }} className={control}>
            {PAGES.map((n) => <option key={n} value={n}>{n ? `${n} at a time` : "All"}</option>)}
          </select>
        </label>
        <button type="button" className={`${control} hover:border-ink`}
          onClick={() => setOpenSet(allOpen ? new Set() : new Set(visible.map((x) => x.report_hash)))}>
          {allOpen ? "Close all" : "Open all"}
        </button>
      </div>
      <p className="num mt-4 text-xs text-quiet" aria-live="polite">Showing {visible.length} of {list.length}{list.length !== incidents.length ? ` (filtered from ${incidents.length})` : ""}</p>
      <div className="mt-3 space-y-4">
        {visible.map((inc) => (
          <IncidentCard key={inc.report_hash} inc={inc} chain={chains[inc.mint]} open={openSet.has(inc.report_hash)}
            onToggle={(o) => setOpenSet((s) => { const n = new Set(s); o ? n.add(inc.report_hash) : n.delete(inc.report_hash); return n; })} />
        ))}
        {!list.length && <div className="sheet p-6 text-quiet">Nothing matches. Clear the search or pick another type.</div>}
      </div>
      {per !== 0 && shown < list.length && (
        <button type="button" onClick={() => setShown((s) => s + per)}
          className="mt-6 w-full border border-dashed border-ink bg-surface px-4 py-3 font-display text-sm uppercase tracking-wider hover:bg-surface-2">
          Show {Math.min(per, list.length - shown)} more <span className="num text-quiet">({list.length - shown} left)</span>
        </button>
      )}
    </div>
  );
}
