"use client";
import { useMemo, useState } from "react";

const CLASSES = [["all", "All"], ["stablecoin", "Stablecoins"], ["stock", "Tokenized stocks"], ["rwa", "Real-world assets"]];
const KIND = { off_peg: "Off peg", price_drift: "Price drift", liquidity_drop: "Liquidity drop" };
const price = (v) => (v == null ? "-" : v < 2 ? `$${v.toFixed(4)}` : `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const usd0 = (v) => (v == null ? "-" : `$${Math.round(v).toLocaleString()}`);
const gapS = (g) => `${g >= 0 ? "+" : ""}${(g * 100).toFixed(2)}%`;
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const SORTS = {
  alerts: ["Alerts first, then biggest gap", (a, b) => (!!b.alert - !!a.alert) || Math.abs(b.gap ?? 0) - Math.abs(a.gap ?? 0)],
  gap: ["Biggest gap", (a, b) => Math.abs(b.gap ?? -1) - Math.abs(a.gap ?? -1)],
  liq_hi: ["Most Solana liquidity", (a, b) => (b.reserve ?? -1) - (a.reserve ?? -1)],
  liq_lo: ["Least Solana liquidity", (a, b) => (a.reserve ?? 9e15) - (b.reserve ?? 9e15)],
  cost_hi: ["Most expensive to sell", (a, b) => (b.cost ?? -1) - (a.cost ?? -1)],
  cost_lo: ["Cheapest to sell", (a, b) => (a.cost ?? 9) - (b.cost ?? 9)],
  name: ["Name A–Z", (a, b) => a.symbol.localeCompare(b.symbol)],
};
const control = "sheet bg-surface px-3 py-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-stamp";

function Spark({ hist, limit }) {
  if (!hist?.length) return <span className="text-quiet">-</span>;
  const W = 120, H = 28, top = Math.max(limit * 1.6, ...hist.map((h) => Math.abs(h[1])));
  const y = (g) => H / 2 - (g / top) * (H / 2 - 2);
  const pts = hist.map((h, i) => `${(hist.length === 1 ? W : (i / (hist.length - 1)) * W).toFixed(1)},${y(h[1]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-28" aria-label={`Gap over the last ${hist.length} hours`}>
      <rect x="0" y={y(limit)} width={W} height={y(-limit) - y(limit)} fill="var(--text)" fillOpacity=".07" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--text)" strokeOpacity=".3" strokeDasharray="2 2" strokeWidth=".6" />
      <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth="1.2" />
    </svg>
  );
}

// rows: [{ id, symbol, name, class, mint, limit, price, ref, gap, reserve, cost, hist, alert: {attestation, reason} | null }]
export default function PegList({ rows }) {
  const [cls, setCls] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("alerts");
  const [per, setPer] = useState(10);
  const [shown, setShown] = useState(10);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => cls === "all" || r.class === cls)
      .filter((r) => !t || r.symbol.toLowerCase().includes(t) || r.name.toLowerCase().includes(t))
      .sort(SORTS[sort][1]);
  }, [rows, cls, q, sort]);
  const visible = per === 0 ? list : list.slice(0, shown);
  const count = (c) => (c === "all" ? rows.length : rows.filter((r) => r.class === c).length);
  const reset = () => setShown(per || 10);
  const status = (r) => {
    if (r.gap == null) return null;
    const bad = Math.abs(r.gap) >= r.limit;
    return <span className={`stamp !text-[10px] ${bad ? "solid" : "ink"}`}>{bad ? (r.class === "stablecoin" ? "Off peg" : "Drifting") : (r.class === "stablecoin" ? "On peg" : "In line")}</span>;
  };
  const alertCell = (r) => r.alert
    ? <a href={acct(r.alert.attestation)} className="text-stamp">● {r.alert.reason.split(",").map((k) => KIND[k] || k).join(", ")}</a>
    : <span className="text-quiet">none</span>;

  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by type">
        {CLASSES.map(([c, label]) => (
          <button key={c} type="button" aria-pressed={cls === c} onClick={() => { setCls(c); reset(); }}
            className={`border px-3 py-1.5 text-sm transition-colors ${cls === c ? "border-ink bg-ink text-surface" : "border-line bg-surface hover:border-ink"}`}>
            {label} <span className="num opacity-70">{count(c)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-48 flex-1 flex-col gap-1"><span className="label">Search</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Symbol or name, e.g. TSLA, gold, USD" className={`${control} placeholder:text-quiet`} />
        </label>
        <label className="flex flex-col gap-1"><span className="label">Sort by</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} className={control}>
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1"><span className="label">Show</span>
          <select value={per} onChange={(e) => { const v = Number(e.target.value); setPer(v); setShown(v || list.length); }} className={control}>
            {[10, 20, 0].map((n) => <option key={n} value={n}>{n ? `${n} at a time` : "All"}</option>)}
          </select>
        </label>
      </div>
      <p className="num mt-4 text-xs text-quiet" aria-live="polite">Showing {visible.length} of {list.length}</p>

      {/* wide screens: a table */}
      <div className="sheet mt-3 hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead><tr className="text-left">
            {["Asset", "Solana sell price", "Reference", "Gap", "Last 72h", "Solana liquidity", "$10k sell costs", "Solana alert"].map((h, i) =>
              <th key={h} className={`label px-4 py-3 font-normal ${[1, 2, 3, 5, 6].includes(i) ? "text-right" : ""}`}>{h}</th>)}
          </tr></thead>
          <tbody>{visible.map((r) => (
            <tr key={r.id} className="border-t border-dashed border-line align-middle">
              <td className="px-4 py-3"><div className="font-display">{r.symbol}</div><div className="text-xs text-quiet">{r.name}</div></td>
              <td className="num px-4 py-3 text-right">{price(r.price)}</td>
              <td className="num whitespace-nowrap px-4 py-3 text-right text-quiet">{r.class === "stablecoin" ? "$1.00 peg" : price(r.ref)}</td>
              <td className="num whitespace-nowrap px-4 py-3 text-right">{r.gap == null ? "-" : <><span className={Math.abs(r.gap) >= r.limit ? "text-stamp" : ""}>{gapS(r.gap)}</span> {status(r)}</>}</td>
              <td className="px-4 py-3"><Spark hist={r.hist} limit={r.limit} /></td>
              <td className="num px-4 py-3 text-right">{usd0(r.reserve)}</td>
              <td className="num px-4 py-3 text-right">{r.cost == null ? <span className="text-quiet">no quote</span> : `${(r.cost * 100).toFixed(2)}%`}</td>
              <td className="px-4 py-3 text-xs">{alertCell(r)}</td>
            </tr>))}</tbody>
        </table>
      </div>

      {/* phones: compact cards */}
      <div className="mt-3 space-y-3 md:hidden">
        {visible.map((r) => (
          <div key={r.id} className="sheet p-4">
            <div className="flex items-baseline justify-between gap-3">
              <div><span className="font-display text-lg">{r.symbol}</span> <span className="text-xs text-quiet">{r.name}</span></div>
              {status(r)}
            </div>
            <div className="num mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <span className="text-quiet">Solana sell price</span><span className="text-right">{price(r.price)}</span>
              <span className="text-quiet">{r.class === "stablecoin" ? "Peg" : "Market price"}</span><span className="text-right">{r.class === "stablecoin" ? "$1.00" : price(r.ref)}</span>
              <span className="text-quiet">Gap</span><span className={`text-right ${r.gap != null && Math.abs(r.gap) >= r.limit ? "text-stamp" : ""}`}>{r.gap == null ? "-" : gapS(r.gap)}</span>
              <span className="text-quiet">Solana liquidity</span><span className="text-right">{usd0(r.reserve)}</span>
              <span className="text-quiet">$10k sell costs</span><span className="text-right">{r.cost == null ? "no quote" : `${(r.cost * 100).toFixed(2)}%`}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs"><Spark hist={r.hist} limit={r.limit} />{alertCell(r)}</div>
          </div>))}
      </div>
      {!list.length && <div className="sheet mt-3 p-6 text-quiet">Nothing matches. Clear the search or pick another type.</div>}
      {per !== 0 && shown < list.length && (
        <button type="button" onClick={() => setShown((s) => s + per)}
          className="mt-5 w-full border border-dashed border-ink bg-surface px-4 py-3 font-display text-sm uppercase tracking-wider hover:bg-surface-2">
          Show {Math.min(per, list.length - shown)} more <span className="num text-quiet">({list.length - shown} left)</span>
        </button>
      )}
    </div>
  );
}
