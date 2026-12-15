import Link from "next/link";
import { recentScores } from "../lib/forward.mjs";
import { watchData } from "../lib/watch.mjs";
import { rugRisk, rugLevel } from "../lib/modelb.mjs";

const PADS = { "pump-fun": "pump.fun", pumpswap: "PumpSwap", "meteora-damm-v2": "Meteora", "meteora-dbc": "Meteora DBC" };
const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const ago = (t) => { const m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); return m < 120 ? `${m} min` : `${Math.round(m / 60)} h`; };
const TONE = { high: "text-stamp", medium: "text-ink", low: "text-quiet" };

// The homepage's live strip: the newest launches the hourly forward test scored, with rug risk and any watcher flag.
export default async function LiveFeed({ n = 8 }) {
  const [recent, w] = await Promise.all([recentScores(n), watchData()]);
  if (!recent.length) return null;
  const flagged = new Set(w.incidents.map((x) => x.mint));
  return (
    <section className="mt-20">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-3xl">Live now <span className="ml-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-[var(--accent)] align-middle" /></h2>
        <Link href="/forward" className="text-sm text-ink underline">Every scored launch →</Link>
      </div>
      <p className="mt-2 text-sm text-quiet">Just scored by the hourly forward test, sealed on Solana before day 2.</p>
      <div className="sheet mt-6 overflow-x-auto">
        <table className="w-full text-sm sm:min-w-[560px]">
          <thead><tr className="text-left">
            <th className="label px-4 py-3 font-normal">Token</th><th className="label px-4 py-3 text-right font-normal">Score</th>
            <th className="label px-4 py-3 font-normal">Rug risk</th><th className="label hidden px-4 py-3 font-normal sm:table-cell">Launchpad</th>
            <th className="label px-4 py-3 text-right font-normal">Scored</th></tr></thead>
          <tbody>{recent.map((r) => {
            const lvl = rugLevel(rugRisk({ launchDex: r.launch_dex, features: r.features, tradesComplete: r.trades_complete, score: r.score }));
            return (
              <tr key={r.mint} className="border-t border-dashed border-line">
                <td className="px-4 py-3"><Link href={`/token/${r.mint}`} className="text-ink">{w.state[r.mint]?.name || short(r.mint)}</Link>
                  {flagged.has(r.mint) && <span className="stamp solid ml-2 !text-[10px]">Flagged</span>}</td>
                <td className="num px-4 py-3 text-right">{Math.round(r.score * 100)}%</td>
                <td className={`px-4 py-3 font-semibold ${TONE[lvl] || ""}`}>{lvl || "-"}</td>
                <td className="hidden px-4 py-3 text-quiet sm:table-cell">{PADS[r.launch_dex] || r.launch_dex || "-"}</td>
                <td className="num px-4 py-3 text-right text-quiet">{ago(r.scored_at)} ago</td>
              </tr>);
          })}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-quiet">Scores rank day-2 trading against other launches. Rug risk is Model B, passed its pre-registered test on 15 Dec.</p>
    </section>
  );
}
