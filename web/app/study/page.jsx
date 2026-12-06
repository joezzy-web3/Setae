import Link from "next/link";
import card from "../../data/report_card.json";
import sel from "../../data/modelsel.json";
import fresh from "../../data/fresh_result.json";

export const metadata = { title: "The study - Setae" };

const NAMES = {
  buy_share: ["Buy share", "Share of trades in the first 30 minutes that were buys"],
  decay: ["Activity holding up", "Trades in minutes 20-30 compared with minutes 0-10"],
  vol_usd: ["Volume", "Dollar volume traded in the first 30 minutes"],
  ret_30m: ["Price move", "Price change over the first 30 minutes"],
  dev_sold_30m: ["Developer sold", "The developer wallet sold within 30 minutes"],
  graduated_30m: ["Fast graduation", "Left the launch curve within 30 minutes"],
  n_trades: ["Trade count", "Number of trades in the first 30 minutes"],
  n_wallets: ["Wallet count", "Distinct wallets trading in the first 30 minutes"],
  top_buyer_share: ["Top-buyer share", "Share of buying done by the single biggest buyer"],
  mint_auth: ["Mint authority", "Creator can still mint new tokens"],
  freeze_auth: ["Freeze authority", "Creator can still freeze holders' tokens"],
};
const ORDER = ["buy_share", "decay", "vol_usd", "ret_30m", "dev_sold_30m", "graduated_30m", "n_trades", "n_wallets", "top_buyer_share", "mint_auth", "freeze_auth"];

function Score({ r }) {
  if (!r) return <span className="text-quiet">-</span>;
  return <span className="num">{r.auc.toFixed(2)} <span className="text-quiet">({r.lo.toFixed(2)}-{r.hi.toFixed(2)})</span></span>;
}

const SOURCES = [
  ["/onchain/pools/megafilter", "Finding new launches by pool age, venue and quote token: the study cohorts and the hourly forward test."],
  ["/onchain/networks/solana/tokens/{mint}/trades/range", "Every trade of the first 30 minutes (the signals), of day 2 (the outcome) and of each watched hour (developer and linked-wallet selling). Trades CoinGecko marks anomalous are dropped."],
  ["/onchain/networks/solana/tokens/{mint}/pools", "A token's first pool, which sets its launch time and launch venue, and its liquidity."],
  ["/onchain/networks/solana/tokens/{mint}/info", "The developer wallet, and the mint and freeze authority checks in the study."],
  ["/onchain/networks/solana/pools/{pool}/liquidity_events", "Liquidity removals on PumpSwap and Meteora DAMM v2 pools: the rule that caught CLAUDIA."],
  ["/onchain/networks/solana/wallets/{wallet}/transfers", "Wallets the developer handed the token to, so their selling counts as developer-linked."],
  ["/onchain/networks/solana/tokens/multi/{mints}", "Liquidity and price of 30 tokens per call: fast liquidity flags and the peg watch."],
  ["/simple/price, /coins/markets, /coins/categories/list", "Market prices of tokenized stocks and real-world assets, and finding them on Solana from CoinGecko's own categories."],
  ["/onchain/networks/solana/tokens/{mint}/ohlcv/hour", "The dollar-volume outcome, run alongside as a second definition of still trading."],
];

function Verdict({ text }) {
  const map = [
    ["HOLDS (24h and 7d)", "Holds everywhere", "stamp solid"],
    ["HOLDS (24h only)", "Day 2 only", "stamp blue"],
    ["ARTIFACT", "Artifact", "stamp ink"],
    ["NO SIGNAL", "Coin flip", "stamp"],
    ["UNSTABLE", "Flips sides", "stamp"],
    ["NEVER FIRES", "Never set", "stamp"],
  ];
  const [, label, cls] = map.find(([k]) => text.startsWith(k)) || [null, text, "stamp ink"];
  return <span className={cls}>{label}</span>;
}

export default function Study() {
  const m = card.meta;
  const chosen = sel?.chosen;
  return (
    <div className="pt-16">
      <p className="label">The study</p>
      <h1 className="mt-4 max-w-3xl">Two signals held up everywhere. Most popular ones did not.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        {m.tokens.toLocaleString()} real Solana launches (at least 20 trades from 10 wallets in their first 30 minutes),
        launched {Math.round(Number(m.check_days[0]))}-{Math.round(Number(m.learn_days[1]))} days before collection. Each signal was learned on the older
        launches and scored on the newer ones it never saw.
      </p>

      <section className="mt-16">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-2xl">Signal report card</h2>
          <p className="text-sm text-quiet">Score: AUC, how well the signal ranks launches that kept trading above ones that did not. 0.50 is a coin flip, 1.00 is perfect. Range: 95% confidence.</p>
        </div>
        {/* Phones: one card per signal, so nothing scrolls sideways */}
        <ol className="sheet tape mt-8 md:hidden">
          {ORDER.map((k) => {
            const s = card.signals[k];
            return (
              <li key={k} className="border-t border-dashed border-line px-4 py-4 first:border-t-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><div className="text-ink">{NAMES[k][0]}</div><div className="text-xs text-quiet">{NAMES[k][1]}</div></div>
                  <div className="shrink-0"><Verdict text={s.verdict} /></div>
                </div>
                {s.fires_on !== undefined
                  ? <p className="num mt-2 text-xs text-quiet">Fired on {s.fires_on} of {s.of} launches</p>
                  : <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
                      <div><dt className="label">Day 2</dt><dd className="mt-1"><Score r={s.alive_24h_strict} /></dd></div>
                      <div><dt className="label">Day 8</dt><dd className="mt-1"><Score r={s.alive_7d_strict} /></dd></div>
                    </dl>}
              </li>
            );
          })}
        </ol>
        <div className="sheet tape mt-8 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="text-left">
                <th className="label px-4 py-3 font-normal">Signal</th>
                <th className="label px-4 py-3 text-right font-normal">Still trading day 2</th>
                <th className="label px-4 py-3 text-right font-normal">Still trading day 8</th>
                <th className="label px-4 py-3 font-normal">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {ORDER.map((k) => {
                const s = card.signals[k];
                return (
                  <tr key={k} className="border-t border-dashed border-line align-middle">
                    <td className="px-4 py-3"><div className="text-ink">{NAMES[k][0]}</div><div className="text-xs text-quiet">{NAMES[k][1]}</div></td>
                    <td className="px-4 py-3 text-right">{s.fires_on !== undefined ? <span className="num text-quiet">fired {s.fires_on} / {s.of}</span> : <Score r={s.alive_24h_strict} />}</td>
                    <td className="px-4 py-3 text-right">{s.fires_on !== undefined ? <span className="text-quiet">-</span> : <Score r={s.alive_7d_strict} />}</td>
                    <td className="px-4 py-4"><Verdict text={s.verdict} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-quiet">
          "Still trading" means at least 10 trades from 5 different wallets during that day. A second, dollar-based definition was
          run alongside; a signal only holds if it passes both. Data by Coingecko API.
        </p>
        <p className="mt-3 text-sm text-quiet">
          Mint and freeze authority were set on none of these launches: launchpads like pump.fun revoke both when they create a
          token, so the check most rug checkers lead with cannot tell these launches apart. The risk sits in who controls the
          liquidity, which is what the watcher follows.
        </p>
        <p className="mt-3 text-sm text-quiet">
          Volume scores 0.64 here and 0.74 in the one-shot test below. Same outcome (the trades-only Day 2 column), same measure,
          different launches: here it is the newest launches of this study, held out from learning; below it is 1,232 older launches
          collected after the model was frozen. The test compares model and volume on the same launches, so a sample where volume
          does better raises the bar the model had to clear.
        </p>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl">What we did not claim</h2>
        <div className="space-y-4 text-quiet">
          <p>Our first combined model did not beat plain volume once survival was measured by real trading rather than dollars.
            We stopped there instead of tuning until it passed, because a model tuned on its own test proves nothing.</p>
          <p>This keeps every number on this site honest: nothing here is a prediction that has not been tested on data it never saw.</p>
        </div>
      </section>

      <section className="mt-20 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl">Pre-registered test</h2>
        <div className="space-y-4 text-quiet">
          {chosen && <p>New signals were built and eight candidate models compared on older launches only. The winner,
            <span className="text-ink"> {chosen.set} with boosted trees</span>, beat volume in every time-split
            (average lift <span className="num text-ink">+{chosen.mean_lift.toFixed(3)}</span>). It was then frozen in git
            before any fresh data existed.</p>}
          <p><a href="https://github.com/joezzy-web3/Setae/blob/main/prereg.md" className="text-ink">Read the pre-registration</a> (commit <span className="num">795771c</span>). It was written under the project&apos;s earlier name, Tailproof, and is left unedited.</p>
          {fresh ? (
            <div className="sheet tilt-r p-5 text-ink">
              <p className="label">One-shot result on fresh launches</p>
              <p className="mt-2 font-display text-3xl">{fresh.verdict === "PASS" ? "Passed" : "Did not pass"}</p>
              <p className="num mt-2 text-sm text-quiet">
                {fresh.primary_24h.n} launches · AUC: model {fresh.primary_24h.auc_model} vs volume {fresh.primary_24h.auc_volume} ·
                lift {fresh.primary_24h.lift >= 0 ? "+" : ""}{fresh.primary_24h.lift} ({fresh.primary_24h.lift_95[0]} to {fresh.primary_24h.lift_95[1]})
              </p>
            </div>
          ) : (
            <p className="rounded-[var(--radius-lg)] border border-dashed border-line-strong p-5">The one-shot test on fresh launches runs once; its result appears here unedited.</p>
          )}
        </div>
      </section>

      <section id="limits" className="mt-20 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl">What this does not show</h2>
        <ul className="list-disc space-y-3 pl-5 text-quiet">
          <li><span className="text-ink">Trading, not safety.</span> The model predicts whether a launch is still traded on day 2. A launch can trade well for 30 minutes and still be pulled later, as CLAUDIA was at minute 69, which is why Setae keeps watching each launch for 48 hours.</li>
          <li><span className="text-ink">Unseen, not yet future.</span> The fresh launches were collected after the freeze, but they had launched 31–46 days earlier, older than the study&apos;s. The <Link href="/forward" className="text-ink underline">forward test</Link> is the check on brand-new launches: it commits each score on Solana before the outcome exists, and its record is days old.</li>
          <li><span className="text-ink">One outcome definition on the fresh set.</span> The fresh test uses the trades-only definition (10 trades from 5 wallets on day 2), the same as the model was chosen on. The second, dollar-based definition was not used there because CoinGecko&apos;s hourly candles reach back about 41 days. The pre-registration says so.</li>
          <li><span className="text-ink">Dead launches are in the sample.</span> Launches were listed by pool age, and most had died: about half were not traded on day 2 and three in four were not traded on day 8, in both sets. A launch only counts if it had 20 trades from 10 wallets in its first 30 minutes, the kind of launch the model is meant for.</li>
          <li><span className="text-ink">The study&apos;s own lift is optimistic.</span> +0.136 is the best of eight candidates; the fresh test&apos;s +0.101 is the number to quote.</li>
        </ul>
      </section>

      <section id="data" className="mt-20 grid gap-10 md:grid-cols-[1fr_2fr]">
        <div>
          <h2 className="text-2xl">Where the data comes from</h2>
          <p className="mt-3 text-sm text-quiet">CoinGecko&apos;s API is Setae&apos;s only market data source: the study, the forward test, the watcher, the bots and this site. The key stays on the server.</p>
        </div>
        <ul className="sheet divide-y divide-dashed divide-line">
          {SOURCES.map(([ep, what]) => (
            <li key={ep} className="p-4">
              <p className="num break-all text-xs text-ink">{ep}</p>
              <p className="mt-1 text-sm text-quiet">{what}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
