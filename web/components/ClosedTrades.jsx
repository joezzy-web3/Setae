"use client";
import { useMemo, useState } from "react";

const BOT = { guarded: "Guarded", careful: "Careful", everything: "Everything" };
const usd = (v) => `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const SORTS = { newest: ["Newest", (a, b) => b.exit_at - a.exit_at], best: ["Best result", (a, b) => b.pnl - a.pnl], worst: ["Worst result", (a, b) => a.pnl - b.pnl] };
const PAGE = 20;

function Chip({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`num cursor-pointer border border-[var(--text)] px-3 py-1 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] ${on ? "bg-[var(--text)]" : "bg-surface hover:-translate-y-px"}`}
      style={on ? { color: "var(--surface)" } : undefined}>{children}</button>
  );
}

export default function ClosedTrades({ trades, stake, emptyText }) {
  const [result, setResult] = useState("all"), [bot, setBot] = useState("all"), [sort, setSort] = useState("newest"), [shown, setShown] = useState(PAGE);
  const bots = useMemo(() => Object.keys(BOT).filter((b) => trades.some((t) => t.strategy === b)), [trades]);
  const count = (r) => trades.filter((t) => (bot === "all" || t.strategy === bot) && (r === "all" || (r === "wins" ? t.pnl > 0 : t.pnl <= 0))).length;
  const rows = useMemo(() => trades
    .filter((t) => (bot === "all" || t.strategy === bot) && (result === "all" || (result === "wins" ? t.pnl > 0 : t.pnl <= 0)))
    .sort(SORTS[sort][1]), [trades, bot, result, sort]);

  if (!trades.length) return <div className="sheet mt-6 px-4 py-6 text-sm text-quiet">{emptyText}</div>;
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Chip on={result === "all"} onClick={() => { setResult("all"); setShown(PAGE); }}>All {count("all")}</Chip>
        <Chip on={result === "wins"} onClick={() => { setResult("wins"); setShown(PAGE); }}>Wins {count("wins")}</Chip>
        <Chip on={result === "losses"} onClick={() => { setResult("losses"); setShown(PAGE); }}>Losses {count("losses")}</Chip>
        {bots.length > 1 && <span className="mx-1 text-quiet">·</span>}
        {bots.length > 1 && <Chip on={bot === "all"} onClick={() => { setBot("all"); setShown(PAGE); }}>All bots</Chip>}
        {bots.length > 1 && bots.map((b) => <Chip key={b} on={bot === b} onClick={() => { setBot(b); setShown(PAGE); }}>{BOT[b]}</Chip>)}
        <label className="num ml-auto flex items-center gap-2 text-xs text-quiet">Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="num cursor-pointer border border-[var(--text)] bg-surface px-2 py-1 text-xs text-ink">
            {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="sheet mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead><tr className="text-left">{["Closed", "Bot", "Token", "Score", `What's left of $${stake}`, "Result", "Why it sold"].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
          <tbody>{rows.length ? rows.slice(0, shown).map((t) => (
            <tr key={`${t.strategy}${t.mint}`} className="border-t border-dashed border-line">
              <td className="num px-4 py-2 text-quiet">{when(t.exit_at)}</td>
              <td className="px-4 py-2">{BOT[t.strategy] || t.strategy}</td>
              <td className="px-4 py-2"><a href={`/token/${t.mint}`} className="text-ink">{t.name}</a></td>
              <td className="num px-4 py-2">{Math.round(t.score * 100)}%</td>
              <td className="num px-4 py-2">{usd(t.usd_out)}</td>
              <td className={`num px-4 py-2 ${t.pnl < 0 ? "text-stamp" : t.pnl > 0 ? "text-blueink" : ""}`}>{t.pnl > 0 ? "+" : ""}{usd(t.pnl)}</td>
              <td className="px-4 py-2 text-quiet">{t.exit_reason}</td>
            </tr>)) : <tr><td colSpan={7} className="px-4 py-6 text-quiet">None yet.</td></tr>}</tbody>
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
