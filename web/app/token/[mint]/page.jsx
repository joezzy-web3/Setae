import Link from "next/link";
import { readLaunch } from "../../../lib/launch.mjs";
import MintSearch from "../../../components/MintSearch";
import IncidentCard from "../../../components/IncidentCard";
import { band } from "../../../lib/calib.mjs";
import { watchData } from "../../../lib/watch.mjs";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export async function generateMetadata({ params }) {
  const { mint } = await params;
  return { title: `Launch read ${mint.slice(0, 6)}… - Setae` };
}

const SIGNALS = [
  ["fresh_late", "New wallets still arriving", "Share of wallets first seen in minutes 20-30", "better"],
  ["net_flow", "Net buying", "Buy dollars minus sell dollars, as a share of all", "better"],
  ["buy_share", "Buy share", "Share of trades that were buys", "better"],
  ["decay", "Activity holding up", "Trades in minutes 20-30 vs 0-10", "better"],
  ["vol_usd", "Volume", "Dollars traded in the first 30 minutes", "better"],
  ["seller_buyer_ratio", "Sellers per buyer", "Distinct sellers divided by distinct buyers", "worse"],
  ["median_trade_usd", "Typical trade size", "Median trade in dollars", "better"],
  ["max_block_buyers", "Crowd in one block", "Most distinct buyers inside a single block", "better"],
  ["dev_sell_ratio", "Developer selling", "Developer's sells compared with their buys", "worse"],
  ["dev_prior", "Developer's earlier launches", "Launches by the same wallet seen before this one", "worse"],
];
const pct = (x) => `${Math.round(x * 100)}%`;
const fmt = (k, v) => k === "vol_usd" || k === "median_trade_usd" ? `$${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
  : ["fresh_late", "buy_share"].includes(k) ? pct(v) : k === "net_flow" ? `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`
  : ["decay", "seller_buyer_ratio", "dev_sell_ratio"].includes(k) ? `${Number(v).toFixed(2)}×` : String(v);
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";

function Notice({ title, children }) {
  return <section className="sheet tape mt-10 max-w-2xl p-6"><h2 className="text-2xl">{title}</h2><div className="mt-3 space-y-3 text-quiet">{children}</div></section>;
}

export default async function Token({ params }) {
  const { mint } = await params;
  let r;
  try { r = await readLaunch(mint); } catch (e) { r = { status: "error", mint, detail: "The reader could not reach CoinGecko." }; }
  const head = (
    <header className="grid gap-8 pt-16 md:grid-cols-[1fr_minmax(300px,380px)] md:items-start">
      <div className="min-w-0">
      <p className="label">Launch read</p>
      <h1 className="mt-3 break-words">{r.name || "Unknown token"}{r.symbol && r.symbol !== r.name ? <span className="text-quiet"> · {r.symbol}</span> : null}</h1>
      <p className="num mt-3 break-all text-sm text-quiet">{mint}</p>
      {r.t0 && <p className="mt-2 text-sm text-quiet">Launched {when(r.t0)}{r.launchDex ? ` on ${r.launchDex}` : ""} · {r.ageMin < 120 ? `${r.ageMin} minutes` : r.ageMin < 2880 ? `${Math.round(r.ageMin / 60)} hours` : `${Math.round(r.ageMin / 1440)} days`} ago</p>}
      </div>
      <div className="md:pt-6"><MintSearch label="Read another launch" compact /></div>
    </header>
  );
  if (r.status === "invalid") return <>{head}<Notice title="That is not a Solana token address">Paste the token&apos;s mint address, the long base58 string.</Notice></>;
  if (r.status === "not_found") return <>{head}<Notice title="No pools found for this token">CoinGecko has no Solana trading pool for this address yet. New tokens can take a few minutes to appear.</Notice></>;
  if (r.status === "error") return <>{head}<Notice title="The read did not finish">{r.detail} Nothing was guessed. Try again in a minute.</Notice></>;
  if (r.status === "too_early") return <>{head}<Notice title={`Come back in ${r.readyInMin} minute${r.readyInMin === 1 ? "" : "s"}`}>Setae reads the first 30 minutes after launch, and this launch is only {r.ageMin} minutes old. Reading it earlier would not be the test the model passed.</Notice></>;
  if (r.status === "no_history") return <>{head}<Notice title="No trade history for the launch window">CoinGecko returned no trades for this token&apos;s first 30 minutes. Setae is built for recent launches; older tokens may fall outside the trade history that is kept.</Notice></>;

  const f = r.features;
  const w = await watchData();
  const incs = w.incidents.filter((x) => x.mint === mint);
  const ws = w.state[mint];
  const chain = ws ? { live: ws.onchain ? { attestation: ws.onchain.attestation, expiry: ws.onchain.expiry } : null, closed: !ws.onchain && (ws.chain_log || []).length > 0 } : null;
  return (
    <>
      {head}
      {incs.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl">Flagged by the watcher after the first 30 minutes</h2>
          <div className="mt-6 grid items-start gap-8 md:grid-cols-2">{incs.map((inc) => <IncidentCard key={inc.report_hash} inc={inc} chain={chain} showToken={false} open />)}</div>
        </section>
      )}

      {r.launchDex === "pumpswap" && (
        <p className="sheet mt-8 max-w-3xl p-4 text-sm"><span className="stamp solid mr-2">Creator-held liquidity</span> This launch began as a PumpSwap pool funded by its creator, who holds the pool&apos;s LP tokens and can withdraw all of its liquidity at any time. Most liquidity pulls Setae has recorded came from launches that began this way. The score below reads trading behaviour; it cannot see who can pull the pool.</p>
      )}
      {!r.realLaunch ? (
        <Notice title="Too quiet to read">
          <p>In its first 30 minutes this launch had <span className="num text-ink">{f.n_trades}</span> trades from <span className="num text-ink">{f.n_wallets}</span> wallets.
            The model was only tested on launches with at least 20 trades from 10 wallets, so it gives no score here.</p>
        </Notice>
      ) : (
        <section className="mt-10 grid gap-8 md:grid-cols-[1.3fr_1fr]">
          <div className="sheet tape p-6">
            <span className={`stamp ${r.rank >= 0.75 ? "solid" : r.rank < 0.25 ? "" : "blue"}`}>{r.rank >= 0.75 ? "Strong start" : r.rank < 0.25 ? "Weak start" : "Mixed start"}</span>
            <p className="mt-5 font-display text-4xl leading-tight">Ranks above {pct(r.rank)} of the launches we studied.</p>
            <p className="mt-4 text-quiet">Model score <span className="num text-ink">{pct(r.score)}</span>. {band(r.score) && <>On the fresh test, launches scored {band(r.score).bucket} were still trading on day 2 <span className="num text-ink">{pct(band(r.score).actual)}</span> of the time ({band(r.score).n} launches). </>}
              Volume alone would rank it above <span className="num text-ink">{pct(r.volRank)}</span>.</p>
            <p className="mt-3 text-sm text-quiet">The model beat volume on 1,232 fresh launches (<Link href="/study" className="text-ink">see the test</Link>). Its estimates can run high when the market cools; live calibration is on the <Link href="/forward" className="text-ink">forward test</Link> page.</p>
            {!r.tradesComplete && <p className="mt-3 text-sm text-quiet">This launch was very busy: only the most recent 4,500 trades of its first 30 minutes were read.</p>}
          </div>
          <div className="space-y-8">
            <div className="sheet tilt-r p-6">
              <p className="label">{r.similar.n} most similar past launches</p>
              <p className="mt-3"><span className="font-display text-4xl">{pct(r.similar.alive24)}</span> <span className="text-quiet">still traded on day 2</span></p>
              <p className="mt-1"><span className="font-display text-2xl">{pct(r.similar.alive7)}</span> <span className="text-quiet">on day 8</span></p>
              <p className="mt-3 text-sm text-quiet">Measured history, not a prediction: closest launches in the study by the same 10 signals.</p>
            </div>
            {r.actual && (
              <div className="sheet p-6">
                <p className="label">What actually happened</p>
                <span className={`stamp mt-3 ${r.actual.alive ? "solid" : ""}`}>{r.actual.alive ? "Still trading on day 2" : "Gone quiet by day 2"}</span>
                <p className="num mt-3 text-sm text-quiet">{r.actual.trades}{r.actual.trades >= 300 ? "+" : ""} trades from {r.actual.wallets} wallets during day 2.</p>
                <p className="mt-2 text-sm">{(r.score >= 0.5) === r.actual.alive ? "The read was right." : "The read was wrong. Misses happen; the forward test counts them."}</p>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="mt-16">
        <h2 className="text-2xl">The first 30 minutes</h2>
        <div className="sheet mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left"><th className="label px-4 py-3 font-normal">Signal</th><th className="label px-4 py-3 text-right font-normal">This launch</th><th className="label px-4 py-3 font-normal">Compared with studied launches</th></tr></thead>
            <tbody>{SIGNALS.map(([k, name, what, dir]) => (
              <tr key={k} className="border-t border-dashed border-line align-middle">
                <td className="px-4 py-3"><div>{name}</div><div className="text-xs text-quiet">{what} · higher was {dir} in the study</div></td>
                <td className="num px-4 py-3 text-right">{fmt(k, f[k])}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="relative h-2 w-40 bg-surface-2" aria-hidden="true"><div className="absolute inset-y-0 left-0 bg-ink" style={{ width: pct(r.percentiles[k]) }} /><div className="absolute -top-1 h-4 w-px bg-ink" style={{ left: pct(r.percentiles[k]) }} /></div>
                    <span className="num text-xs text-quiet">higher than {pct(r.percentiles[k])}</span>
                  </div>
                </td>
              </tr>))}</tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-quiet">{f.n_trades} trades from {f.n_wallets} wallets in the first 30 minutes · only trades CoinGecko marks as normal are counted · Data by Coingecko API ·{" "}
          <a href={`/api/launch/${mint}`} className="text-ink">JSON for bots</a></p>
      </section>
    </>
  );
}
