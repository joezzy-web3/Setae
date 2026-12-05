import Link from "next/link";
import MintSearch from "../../components/MintSearch";
import { recentScores } from "../../lib/forward.mjs";
import { watchData } from "../../lib/watch.mjs";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export const metadata = { title: "Read a launch - Setae" };
const pct = (x) => `${Math.round(x * 100)}%`;
const ago = (t) => { const m = Math.max(1, Math.round((Date.now() / 1000 - t) / 60)); return m < 120 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;

const GETS = [
  ["Where it ranks", "The pre-registered model's score, how often launches with that score were still trading on day 2 in the fresh test, and where it sits among the 1,197 launches we studied, next to volume alone."],
  ["Its closest look-alikes", "The 60 past launches with the most similar first 30 minutes, and how many of them were still trading on day 2 and day 8."],
  ["What actually happened", "Once day 2 is over, the real result, so you can see whether the read was right."],
  ["Watcher flags", "If the token was watched and its developer sold, wallets linked to the developer sold, or its liquidity was pulled, that shows first."],
];

export default async function Read() {
  const [recent, w] = await Promise.all([recentScores(12), watchData()]);
  const flagged = new Set(w.incidents.map((x) => x.mint));
  return (
    <div className="pt-16">
      <p className="label">Read a launch</p>
      <h1 className="mt-4 max-w-3xl">Paste a token. See what its first 30 minutes are worth.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        Any Solana token with a trading pool on CoinGecko can be read, from 30 minutes after its first pool opens.
        The read uses only those first 30 minutes, the same way the model was tested.
      </p>
      <div className="mt-8 max-w-2xl"><MintSearch label="Token address (mint)" /></div>

      <section className="mt-16 grid gap-6 md:grid-cols-4">
        {GETS.map(([t, d], i) => (
          <div key={t} className={`sheet p-5 ${i % 2 ? "tilt-r" : ""}`}>
            <p className="label">{t}</p>
            <p className="mt-3 text-sm text-quiet">{d}</p>
          </div>
        ))}
      </section>

      <section className="mt-16 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <h2 className="text-2xl">Just scored by the forward test</h2>
          <p className="mt-2 text-sm text-quiet">The newest launches scored live, every hour. Click one to read it.</p>
          <div className="sheet mt-6 overflow-x-auto">
            <table className="w-full text-sm sm:min-w-[480px]">
              <thead><tr className="text-left"><th className="label px-4 py-3 font-normal">Token</th><th className="label px-4 py-3 text-right font-normal">Model</th><th className="label px-4 py-3 text-right font-normal">Trades · wallets</th><th className="label hidden px-4 py-3 text-right font-normal sm:table-cell">Scored</th></tr></thead>
              <tbody>{recent.length ? recent.map((r) => (
                <tr key={r.mint} className="border-t border-dashed border-line">
                  <td className="px-4 py-3">
                    <Link href={`/token/${r.mint}`} className="text-ink">{w.state[r.mint]?.name || short(r.mint)}</Link>
                    {flagged.has(r.mint) && <span className="stamp solid ml-2 !text-[10px]">Flagged</span>}
                  </td>
                  <td className="num px-4 py-3 text-right">{pct(r.score)}</td>
                  <td className="num px-4 py-3 text-right text-quiet">{r.n_trades} · {r.n_wallets}</td>
                  <td className="num hidden px-4 py-3 text-right text-quiet sm:table-cell">{ago(r.scored_at)}</td>
                </tr>)) : <tr><td colSpan={4} className="px-4 py-6 text-quiet">The forward test has not scored anything yet today.</td></tr>}</tbody>
            </table>
          </div>
        </div>
        <aside className="space-y-8">
          <div className="sheet tape p-6 text-sm text-quiet">
            <p className="label">Good to know</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li>Launches with fewer than 20 trades from 10 wallets in their first 30 minutes get no score: the model was never tested on them.</li>
              <li>The model was built on recent launches. Older tokens are read from their own first 30 minutes too, if CoinGecko still has those trades.</li>
              <li>A read is a measured estimate, not advice. Its live hit rate is on the <Link href="/forward" className="text-ink">forward test</Link> page.</li>
            </ul>
          </div>
          <div className="sheet tilt-r p-6 text-sm text-quiet">
            <p className="label">For bots and apps</p>
            <p className="mt-3">The same read as JSON, with any watcher flags and the Solana alert address:</p>
            <p className="num mt-2 break-all text-ink">GET /api/launch/&lt;mint&gt;</p>
            <p className="mt-2">Reads are cached, and each visitor gets {30} fresh reads every 10 minutes. A guard verdict, an MCP server and paper-trading results are on the <a href="/bots" className="text-ink">Bots</a> page.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}
