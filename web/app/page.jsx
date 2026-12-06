import Link from "next/link";
import GeckoEngraving from "../components/GeckoEngraving";
import MintSearch from "../components/MintSearch";
import CoinGlobe from "../components/CoinGlobe";
import { watchData } from "../lib/watch.mjs";
import card from "../data/report_card.json";
import fresh from "../data/fresh_result.json";

const count = (word) => Object.values(card.signals).filter((s) => s.verdict.startsWith(word)).length;

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly

// The launches being watched now (flagged ones first), as coins for the globe in the gecko's ring.
async function globeCoins() {
  const { state, incidents } = await watchData();
  const flagged = new Set(incidents.map((x) => x.mint));
  const now = Date.now() / 1000;
  const ticker = (name, mint) => (String(name || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || mint.slice(0, 4));
  const list = Object.entries(state).filter(([m, s]) => s.t0 > now - 48 * 3600 || flagged.has(m))
    .sort(([a, x], [b, y]) => (flagged.has(b) - flagged.has(a)) || y.t0 - x.t0).slice(0, 40)
    .map(([mint, s]) => ({ mint, name: s.name || mint.slice(0, 6), ticker: ticker(s.name, mint), flagged: flagged.has(mint) }));
  const red = list.filter((c) => c.flagged), rest = list.filter((c) => !c.flagged), out = [];   // spread red coins over the sphere
  const every = Math.max(1, Math.round(list.length / Math.max(1, red.length)));
  for (let i = 0; red.length || rest.length; i++) out.push((i % every === 0 && red.length) || !rest.length ? red.shift() : rest.shift());
  return out;
}

export default async function Home() {
  const coins = await globeCoins();
  const holds = Object.values(card.signals).filter((s) => s.verdict.includes("24h and 7d")).length;
  const noise = count("NO SIGNAL") + count("UNSTABLE") + count("ARTIFACT");
  return (
    <>
      <section className="grid items-center gap-10 pt-16 md:grid-cols-[1.15fr_1fr] md:pt-24">
        <div className="fade-in">
          <p className="label mb-6">A study of {card.meta.tokens.toLocaleString()} Solana launches</p>
          <h1>Most launch checks were never tested. <span className="text-stamp">We tested them.</span></h1>
          <p className="mt-6 max-w-xl text-lg text-quiet">
            Of the first-30-minute signals traders and bots lean on, most failed. Setae scores every new
            launch with the model that survived, commits each score on Solana before the outcome exists, and
            publishes how often it is wrong.
          </p>
          {fresh && (
            <div className="sheet tilt-r mt-8 max-w-xl p-4">
              <span className={`stamp ${fresh.verdict === "PASS" ? "solid" : ""}`}>{fresh.verdict === "PASS" ? "Passed" : "Did not pass"}</span>
              <p className="mt-3 text-sm">
                Frozen before the data existed, tested once on <span className="num">{fresh.primary_24h.n.toLocaleString()}</span> fresh launches:
                the model scored <span className="num">{fresh.primary_24h.auc_model.toFixed(2)}</span> where plain volume scored <span className="num">{fresh.primary_24h.auc_volume.toFixed(2)}</span>.
              </p>
              <p className="mt-2 text-xs text-quiet">
                AUC on day-2 trading; 0.50 is a coin flip. The fresh launches were unseen but older than the study&apos;s;
                the <Link href="/forward" className="text-ink underline">forward test</Link> checks brand-new ones and is only days old.{" "}
                <Link href="/study#limits" className="text-ink underline">What this does not show</Link>
              </p>
            </div>
          )}
          <div className="mt-8 max-w-xl"><MintSearch /></div>
        </div>
        <figure className="fade-in">
          <div className="relative mx-auto w-full max-w-md">
            <GeckoEngraving className="w-full" />
            <CoinGlobe coins={coins} />
          </div>
          <figcaption className="mx-auto mt-2 max-w-sm text-center text-xs text-quiet">
            <span className="text-ink">setae</span> (SEE-tee): the tiny hairs on a gecko&apos;s toes that let it grip.
            A launch with grip is still trading on day two.
            {coins.length > 0 && <><br />Inside the ring: the launches Setae is watching now. Red ones were flagged.</>}
          </figcaption>
        </figure>
      </section>

      <section className="mt-24 grid grid-cols-2 gap-6 md:grid-cols-4">
        {[
          [card.meta.tokens.toLocaleString(), "real launches studied, from first trade to day 8"],
          [String(holds), "signals that held up under every definition we tried"],
          [String(noise), `popular signals that were coin flips, unstable, or an artifact; ${count("HOLDS (24h only)")} more held on day 2 only`],
          ["0", `of ${card.meta.tokens.toLocaleString()} launches still had a mint or freeze authority: launchpads like pump.fun revoke both at creation, so this popular check cannot tell them apart.`],
        ].map(([n, text], i) => (
          <div key={text} className={`sheet ${i % 2 ? "tilt-r" : ""} ${i === 3 ? "tape" : ""} p-5`}>
            <div className="font-display text-5xl text-ink">{n}</div>{i === 3 && <span className="stamp mt-3">Says nothing here</span>}
            <p className="mt-2 text-sm text-quiet">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-24">
        <h2 className="text-3xl">How it fits together</h2>
        <p className="mt-2 max-w-2xl text-quiet">Five steps, each one checking the last. Every step has its own page and its own public record.</p>
        <ol className="mt-8 grid gap-4 md:grid-cols-5">
          {[["1", "Test", "Measure which first-30-minute signals predicted day-2 trading on 1,197 launches.", "/study"],
            ["2", "Freeze", "Lock the model in git, then test it once on 1,232 launches it never saw.", "https://github.com/joezzy-web3/Setae/blob/main/prereg.md"],
            ["3", "Commit", "Score new launches hourly; put each day's scores on Solana before the outcome exists.", "/forward"],
            ["4", "Watch", "For 48 hours, flag developer selling and pulled liquidity, with an alert on Solana.", "/watch"],
            ["5", "Serve", "Give bots and AI agents the answer: ok, caution or block, by API or MCP.", "/bots"]].map(([n, t, d, href], i) => (
            <li key={t} className="relative">
              <a href={href} className={`sheet block h-full p-5 no-underline ${i % 2 ? "tilt-r" : ""}`}>
                <span className="num text-xs text-quiet">{n}</span>
                <p className="font-display text-2xl">{t} <span aria-hidden="true" className="text-stamp">→</span></p>
                <p className="mt-2 text-sm text-quiet">{d}</p>
              </a>
            </li>))}
        </ol>
      </section>

      <section className="mt-24 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl">Proof, not vibes</h2>
        <div className="space-y-5 text-quiet">
          <p>Rug checkers score tokens with weights someone chose. Setae learns nothing it cannot test: every signal is
            measured on launches the model never saw, and the verdicts that failed are shown, not hidden.</p>
          <p>Every day, the scores are committed on Solana (devnet during the hackathon) before anyone knows how those tokens turned out. A day later the
            same scores are graded in public.</p>
          <p><Link href="/study" className="text-ink">Read the signal report card →</Link></p>
        </div>
      </section>
    </>
  );
}
