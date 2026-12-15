import Link from "next/link";
import { readLaunch, marketNow } from "../../../lib/launch.mjs";
import MintSearch from "../../../components/MintSearch";
import IncidentCard from "../../../components/IncidentCard";
import { band } from "../../../lib/calib.mjs";
import { watchData } from "../../../lib/watch.mjs";
import { fastState } from "../../../lib/fastpaper.mjs";
import { forwardRecord, liveRates } from "../../../lib/forward.mjs";
import { rugRisk, rugLevel } from "../../../lib/modelb.mjs";
import ExitTest from "../../../components/ExitTest";
import { headSha } from "../../../lib/repo.mjs";
import addresses from "../../../data/addresses.json";
import VerifyPrediction from "../../../components/VerifyPrediction";
import CopyText from "../../../components/CopyText";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export async function generateMetadata({ params }) {
  const { mint } = await params;
  return { title: `Launch read ${mint.slice(0, 6)}… - Setae`,
    description: "Setae's read of this Solana launch: score, rug risk, live $100 round-trip quote and any watcher flags.",
    twitter: { card: "summary_large_image" } };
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
const money = (v) => v >= 1e9 ? `$${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${Math.round(v / 1e3)}K` : `$${Math.round(v)}`;
const fmt = (k, v) => k === "vol_usd" || k === "median_trade_usd" ? `$${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
  : ["fresh_late", "buy_share"].includes(k) ? pct(v) : k === "net_flow" ? `${v > 0 ? "+" : ""}${Math.round(v * 100)}%`
  : ["decay", "seller_buyer_ratio", "dev_sell_ratio"].includes(k) ? `${Number(v).toFixed(2)}×` : String(v);
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";

// Plain-language reasons: each signal compared with the studied launches, read in the direction the study found.
const SAY = {
  fresh_late: [(v) => `new wallets still arriving (${fmt("fresh_late", v)} late on)`, (v) => Number(v) === 0 ? "no new wallets after minute 20" : `few new wallets late on (${fmt("fresh_late", v)})`],
  net_flow: [(v) => `more buy dollars than sell dollars (${fmt("net_flow", v)})`, (v) => `more sell dollars than buy dollars (${fmt("net_flow", v)})`],
  buy_share: [(v) => `buyers made ${fmt("buy_share", v)} of trades`, (v) => `only ${fmt("buy_share", v)} of trades were buys`],
  decay: [(v) => `activity holding up (${fmt("decay", v)} late vs early)`, (v) => Number(v) < 0.01 ? "trading stopped by minute 20" : `activity fading (${fmt("decay", v)} late vs early)`],
  vol_usd: [(v) => `strong volume (${fmt("vol_usd", v)})`, (v) => `thin volume (${fmt("vol_usd", v)})`],
  seller_buyer_ratio: [(v) => `few sellers per buyer (${fmt("seller_buyer_ratio", v)})`, (v) => `many sellers per buyer (${fmt("seller_buyer_ratio", v)})`],
  median_trade_usd: [(v) => `solid typical trade (${fmt("median_trade_usd", v)})`, (v) => `tiny typical trade (${fmt("median_trade_usd", v)})`],
  max_block_buyers: [(v) => `a crowd buying at once (${v} in one block)`, (v) => `small buying crowd (at most ${v} in one block)`],
  dev_sell_ratio: [null, (v) => `developer already selling (${fmt("dev_sell_ratio", v)} their buys)`],
  dev_prior: [null, (v) => `developer has launched ${v} token${v === 1 ? "" : "s"} before`],
};
function reasons(r, f) {
  const rows = SIGNALS.map(([k, , , dir]) => ({ k, v: f[k], good: dir === "better" ? r.percentiles[k] : 1 - r.percentiles[k] }))
    .filter((x) => x.v != null && Number.isFinite(Number(x.v)));
  const help = rows.filter((x) => x.good >= 0.7 && SAY[x.k][0]).sort((a, b) => b.good - a.good).slice(0, 3);
  const hurt = rows.filter((x) => x.good <= 0.3 && !(x.k.startsWith("dev_") && Number(x.v) === 0)).sort((a, b) => a.good - b.good).slice(0, 3);
  return { help: help.map((x) => SAY[x.k][0](x.v)), hurt: hurt.map((x) => SAY[x.k][1](x.v)) };
}
// One line per watcher flag, with the numbers: how much, what share, when.
function flagLine(x) {
  const f = x.facts || {}, when = f.hours_after_launch ? `, ${f.hours_after_launch} h after launch` : "";
  if (x.kind === "liquidity_pulled") return `liquidity pulled: ${f.liquidity_removed || "?"}, ${f.share_of_pool_liquidity_removed || "?"} of the pool${f.removed_by_developer === "yes" ? ", by the developer" : ""}${when}`;
  if (x.kind === "dev_sold") return `developer sold ${f.developer_sold || "?"}${f.share_of_all_selling ? `, ${f.share_of_all_selling} of all selling` : ""}${when}`;
  if (x.kind === "linked_sold") return `developer-linked wallets sold ${f.linked_wallets_sold || "?"}${f.linked_wallets_that_sold ? ` (${f.linked_wallets_that_sold} wallets)` : ""}${when}`;
  return `watcher flag: ${x.kind.replaceAll("_", " ")}`;
}
const KINDS = { liquidity_pulled: "liquidity pulled", dev_sold: "developer sold", linked_sold: "developer-linked wallets sold" };

// What live launches like this one did: same launchpad group and score band, from the forward test. Shown from 10 graded.
const PADS = { "pump-fun": "pump.fun", pumpswap: "PumpSwap" };
function liveLine(r, rates) {
  if (!rates || !r.realLaunch) return null;
  const b = r.score >= 0.6 ? "60+" : r.score >= 0.4 ? "40-60" : "0-40";
  const v = PADS[r.launchDex] ? r.launchDex : "other";
  const own = rates[`${v}|${b}`], all = rates[`all|${b}`];
  if (own?.n >= 10) return { ...own, who: PADS[v] ? `${PADS[v]} launches` : "Launches on other launchpads" };
  return all?.n >= 10 ? { ...all, who: "Launches" } : null;
}

// Model B reads the committed forward record when there is one (what its live test scores), else this page's own read.
function rugLine(r, rec) {
  if (!r.realLaunch) return null;
  const p = rugRisk(rec ? { launchDex: rec.launch_dex, features: rec.features, tradesComplete: rec.trades_complete, score: rec.score } : r);
  return rugLevel(p);
}
const RUG_TONE = { high: "text-stamp", medium: "text-ink", low: "text-quiet" };

// One at-a-glance row: small label, the number big, the explanation quiet beside it.
function Glance({ label, value, note }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 border-b border-dashed border-line/30 py-2.5">
      <span className="label w-36 shrink-0">{label}</span>
      <span className="num text-xl font-semibold">{value}</span>
      {note && <span className="text-sm text-quiet">{note}</span>}
    </div>
  );
}

function TheRead({ r, f, incs, fastFlag, fastCleared, watched, watchedBefore, watchEnd, live, rug, mint }) {
  const flagged = incs.length > 0 || !!fastFlag;
  const b = r.realLaunch ? band(r.score) : null, rate = b?.actual;
  const close = r.realLaunch && r.score >= 0.5 && r.score < 0.7;
  const other = close ? band(r.score < 0.6 ? 0.65 : 0.55)?.actual : null;   // the neighbouring band across the 60% line
  const call = flagged ? ["Flagged. Don't trust the score.", "stamp"]
    : !r.realLaunch ? ["Too quiet to call.", "quiet"]
    : close ? ["A close call for tomorrow.", "ink"]
    : rate >= 0.6 ? ["A stronger start than most.", "ink"] : ["Likely quiet by tomorrow.", "ink"];
  const sim = r.similar?.alive24;
  const disagree = !flagged && !close && sim != null && rate != null && Math.abs(sim - rate) >= 0.25;
  const { help, hurt } = r.realLaunch ? reasons(r, f) : { help: [], hurt: [] };
  const cant = [
    ...incs.map((x) => ["bad", flagLine(x)]),
    ...(fastFlag ? [["bad", `Liquidity fell from $${fastFlag.before.toLocaleString()} to $${fastFlag.after.toLocaleString()} in a fast check`]] : []),
    ...(!fastFlag && fastCleared ? [["warn", `liquidity dipped from $${fastCleared.before.toLocaleString()} to $${fastCleared.after.toLocaleString()}, then came back to $${fastCleared.back_to.toLocaleString()}`]] : []),
    ...(Number.isFinite(r.devHolds) ? [r.devHolds >= 5 ? ["warn", `developer ${r.launchDex === "pumpswap" ? "controls" : "still holds"} ${r.devHolds.toFixed(1)}% of the supply`] : ["ok", `developer holds ${r.devHolds < 0.1 ? "almost none" : `${r.devHolds.toFixed(1)}%`} of the supply`]] : []),
    ...(r.launchDex === "pumpswap" ? [["warn", "rug risk: the creator owns the pool's money and can take it all out at any time"]] : []),
    ...(!flagged && watched ? [["ok", `nothing bad seen yet · Setae keeps watching until ${when(watchEnd)}`]] : []),
    ...(!flagged && watchedBefore ? [["ok", "Setae watched it for its first 48 hours: nothing bad seen"]] : []),
    ...(!flagged && !watched && !watchedBefore ? [["warn", "no live alerts: Setae only watches launches from its own hourly scan"]] : []),
  ];
  const mark = { bad: "✗", warn: "⚠", ok: "✓" };
  return (
    <section className="sheet tape mt-8 max-w-3xl p-6">
      <p className="label">The read</p>
      <p className={`mt-2 font-display text-3xl leading-tight ${call[1] === "stamp" ? "text-stamp" : call[1] === "quiet" ? "text-quiet" : ""}`}>{call[0]}</p>
      {rate != null && !flagged && (close
        ? <p className="mt-1 text-quiet">Launches scored near this kept trading on day 2 between <span className="num text-ink">{pct(Math.min(rate, other ?? rate))}</span> and <span className="num text-ink">{pct(Math.max(rate, other ?? rate))}</span> of the time.</p>
        : <p className="mt-1 text-quiet"><span className="num text-ink">{pct(rate)}</span> of launches with a score like this were still trading on day 2.</p>)}
      <div className="mt-5 border-t border-dashed border-line/30">
        {rug && <Glance label="Rug risk" value={<span className={RUG_TONE[rug]}>{rug}</span>}
          note={<>Model B, <a href="https://github.com/joezzy-web3/Setae/blob/main/prereg_model_b.md" target="_blank" rel="noopener" className="underline">passed</a> its test, 15 Dec</>} />}
        <ExitTest mint={mint} />
        {live && <Glance label="Live, day 2" value={`${live.alive} of ${live.n}`} note={`${live.who} scored like this kept trading`} />}
      </div>
      {disagree && <p className="mt-1 text-sm text-ink">Similar past launches did {sim > rate ? "better" : "worse"} ({pct(sim)}). Treat this as a close call.</p>}
      {(help.length > 0 || hurt.length > 0) && (
        <dl className="mt-4 space-y-2 text-sm">
          {help.length > 0 && <div><dt className="inline font-semibold text-blueink">Helping: </dt><dd className="inline">{help.join(" · ")}</dd></div>}
          {hurt.length > 0 && <div><dt className="inline font-semibold text-stamp">Hurting: </dt><dd className="inline">{hurt.join(" · ")}</dd></div>}
        </dl>
      )}
      <p className="mt-4 text-sm"><span className="font-semibold">Also check: </span></p>
      <ul className="mt-1 space-y-1 text-sm">{cant.map(([k, t]) => <li key={t} className={k === "bad" ? "text-stamp" : k === "warn" ? "text-ink" : "text-quiet"}>{mark[k]} {t}</li>)}</ul>
      <p className="mt-4 text-xs text-quiet">We predict trading activity, not price.</p>
    </section>
  );
}

function Notice({ title, children }) {
  return <section className="sheet tape mt-10 max-w-2xl p-6"><h2 className="text-2xl">{title}</h2><div className="mt-3 space-y-3 text-quiet">{children}</div></section>;
}

export default async function Token({ params }) {
  const { mint } = await params;
  let r;
  const sealed = await forwardRecord(mint).catch(() => null);
  try { r = await readLaunch(mint, sealed?.rec); } catch (e) { r = { status: "error", mint, detail: "The reader could not reach CoinGecko." }; }
  const head = (
    <header className="grid gap-8 pt-16 md:grid-cols-[1fr_minmax(300px,380px)] md:items-start">
      <div className="min-w-0">
      <p className="label">Launch read</p>
      <h1 className="mt-3 break-words">{r.symbol || r.name || "Unknown token"}</h1>
      <p className="num mt-3 break-all text-sm text-quiet">{mint}<CopyText text={mint} /></p>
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
  const [w, fwd, sha, fast, mkt, rates] = await Promise.all([watchData(), Promise.resolve(sealed), headSha(), fastState().catch(() => ({})), marketNow(mint), liveRates().catch(() => null)]);
  const fastFlag = fast?.[mint]?.flag || null, fastCleared = fast?.[mint]?.cleared || null;
  const incs = w.incidents.filter((x) => x.mint === mint);
  const ws = w.state[mint];
  const now = Date.now() / 1000, t0w = ws?.t0 || fwd?.rec?.t0 || r.t0, watchEnd = t0w ? t0w + 48 * 3600 : null;
  const ago = (t) => { const m = Math.round((now - t) / 60); return m < 90 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
  const watchLine = !w.ok ? ["caution", "Watcher data could not be read right now. No flag here does not mean the launch is clean."]
    : ws && now < watchEnd ? [now - (ws.last_checked || 0) > 75 * 60 ? "caution" : "live",
        `Watching until ${when(watchEnd)} · last checked ${ws.last_checked ? ago(ws.last_checked) : "not yet"}`
        + (now - (ws.last_checked || 0) > 75 * 60 ? " · behind schedule, so a new incident may not show yet" : "")
        + (ws.liq_pools === 0 ? " · no PumpSwap or Meteora DAMM v2 pool, so a liquidity pull would not be seen" : "")
        + (ws.partial_hours ? ` · ${ws.partial_hours} busy hour${ws.partial_hours === 1 ? " was" : "s were"} only partly read` : "")]
    : fwd && watchEnd && now >= watchEnd ? ["done", `Watch finished ${when(watchEnd)}, 48 hours after launch. ${incs.length ? `${incs.length} incident${incs.length === 1 ? "" : "s"} recorded.` : "No incident recorded during the watch."}`]
    : fwd ? ["caution", "In the forward test but not on the watch list right now. No flag here does not mean the launch is clean."]
    : ["none", "Not watched. Setae watches the launches its hourly forward test scores; this read was made on request."];
  const chain = ws ? { live: ws.onchain ? { attestation: ws.onchain.attestation, expiry: ws.onchain.expiry } : null, closed: !ws.onchain && (ws.chain_log || []).length > 0 } : null;
  return (
    <>
      {head}
      {mkt?.value > 0 && mkt?.liq != null && (
        <p className="num mt-4 text-sm"><span className="label mr-2">Now</span>{mkt.diluted ? "value (fully diluted)" : "market cap"} {money(mkt.value)} · liquidity {money(mkt.liq)}
          {mkt.liq < 100 ? <> · <span className="text-stamp">almost nothing left in the pool to sell into</span></> : null}</p>
      )}
      <p className={`mt-6 max-w-3xl border-l-4 pl-3 text-sm ${watchLine[0] === "caution" ? "border-stamp text-ink" : "border-line text-quiet"}`}>
        <span className="label mr-2">Watcher</span>{watchLine[1]}
      </p>
      <TheRead r={r} f={f} incs={incs} fastFlag={fastFlag} fastCleared={fastCleared} watched={!!(ws && now < watchEnd)} watchedBefore={!!ws && now >= watchEnd} watchEnd={watchEnd} live={liveLine(r, rates)} rug={rugLine(r, fwd?.rec)} mint={mint} />
      {incs.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl">Flagged by the watcher after the first 30 minutes</h2>
          <div className="mt-6 grid items-start gap-8 md:grid-cols-2">{incs.map((inc) => <IncidentCard key={inc.report_hash} inc={inc} chain={chain} showToken={false} open />)}</div>
        </section>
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

      {fwd ? (
        <section className="mt-16">
          <h2 className="text-2xl">The prediction on record</h2>
          <div className="sheet mt-6 p-6">
            <dl className="grid gap-x-8 gap-y-4 text-sm md:grid-cols-2">
              {[["What it predicts", "Still actively traded on day 2: at least 10 trades from 5 wallets during hours 24 to 48 after launch. It measures trading, not price or profit."],
                ["Committed score", `${pct(fwd.rec.score)} (volume alone: ${pct(fwd.rec.vol_score)})`],
                ["Scored at", `${when(fwd.rec.scored_at)}, ${Math.round((fwd.rec.scored_at - fwd.rec.t0) / 60)} minutes after launch, from the first 30 minutes only`],
                ["Launch window read", fwd.rec.trades_complete === false ? "Partly: the busiest launches are logged, not scored" : "In full"],
                ["Model", `${fwd.rec.model}${fwd.rec.model_sha ? ` · model file ${fwd.rec.model_sha.slice(0, 12)}…` : ""}, frozen before the fresh test`],
                ["Committed in", fwd.root ? `The Merkle root of ${fwd.date} (UTC), ${fwd.root.root.slice(0, 16)}…` : `The Merkle root of ${fwd.date} (UTC), committed after that day closes`]]
                .map(([k, v]) => <div key={k}><dt className="label">{k}</dt><dd className="mt-1 text-ink">{v}</dd></div>)}
            </dl>
            {sha && <VerifyPrediction mint={mint} date={fwd.date} sha={sha} addresses={addresses} />}
          </div>
        </section>
      ) : (
        <p className="mt-12 max-w-3xl text-sm text-quiet">This read was computed on request. It is not part of the hourly forward test, so it was not committed on Solana.</p>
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
        <p className="mt-3 text-sm text-quiet">{f.n_trades} trades from {f.n_wallets} wallets in the first 30 minutes · only trades CoinGecko marks as normal are counted · Data provided by <a href="https://www.coingecko.com" target="_blank" rel="noopener" className="underline">CoinGecko</a> ·{" "}
          <a href={`/api/launch/${mint}`} className="text-ink">JSON for bots</a></p>
      </section>
    </>
  );
}
