import Link from "next/link";
import GeckoEngraving from "../components/GeckoEngraving";
import MintSearch from "../components/MintSearch";
import card from "../data/report_card.json";
import fresh from "../data/fresh_result.json";

const count = (word) => Object.values(card.signals).filter((s) => s.verdict.startsWith(word)).length;

export default function Home() {
  const holds = Object.values(card.signals).filter((s) => s.verdict.includes("24h and 7d")).length;
  const noise = count("NO SIGNAL") + count("UNSTABLE") + count("ARTIFACT");
  return (
    <>
      <section className="grid items-center gap-10 pt-16 md:grid-cols-[1.15fr_1fr] md:pt-24">
        <div className="fade-in">
          <p className="label mb-6">A study of {card.meta.tokens.toLocaleString()} Solana launches</p>
          <h1>Most launch checks were never tested. <span className="text-stamp">We tested them.</span></h1>
          <p className="mt-6 max-w-xl text-lg text-quiet">
            Setae measures which signals from a token&apos;s first 30 minutes actually tell you whether anyone
            will still be trading it tomorrow, and publishes how often it is wrong.
          </p>
          {fresh && (
            <div className="sheet tilt-r mt-8 max-w-xl p-4">
              <span className={`stamp ${fresh.verdict === "PASS" ? "solid" : ""}`}>{fresh.verdict === "PASS" ? "Passed" : "Did not pass"}</span>
              <p className="mt-3 text-sm">
                Frozen before the data existed, tested once on <span className="num">{fresh.primary_24h.n.toLocaleString()}</span> fresh launches:
                the model scored <span className="num">{fresh.primary_24h.auc_model.toFixed(2)}</span> where plain volume scored <span className="num">{fresh.primary_24h.auc_volume.toFixed(2)}</span>.
              </p>
            </div>
          )}
          <div className="mt-8 max-w-xl"><MintSearch /></div>
        </div>
        <figure className="fade-in">
          <GeckoEngraving className="mx-auto w-full max-w-md" />
          <figcaption className="mx-auto mt-2 max-w-sm text-center text-xs text-quiet">
            <span className="text-ink">setae</span> (SEE-tee): the tiny hairs on a gecko&apos;s toes that let it grip.
            A launch with grip is still trading on day two.
          </figcaption>
        </figure>
      </section>

      <section className="mt-24 grid grid-cols-2 gap-6 md:grid-cols-4">
        {[
          [card.meta.tokens.toLocaleString(), "real launches studied, from first trade to day 8"],
          [String(holds), "signals that held up under every definition we tried"],
          [String(noise), "popular signals that were coin flips, unstable, or an artifact"],
          ["0", `times the mint/freeze authority check fired, out of ${card.meta.tokens.toLocaleString()}`],
        ].map(([n, text], i) => (
          <div key={text} className={`sheet ${i % 2 ? "tilt-r" : ""} ${i === 3 ? "tape" : ""} p-5`}>
            <div className="font-display text-5xl text-ink">{n}</div>{i === 3 && <span className="stamp mt-3">Never fired</span>}
            <p className="mt-2 text-sm text-quiet">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-24 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl">Proof, not vibes</h2>
        <div className="space-y-5 text-quiet">
          <p>Rug checkers score tokens with weights someone chose. Setae learns nothing it cannot test: every signal is
            measured on launches the model never saw, and the verdicts that failed are shown, not hidden.</p>
          <p>Every day, the scores are committed on Solana before anyone knows how those tokens turned out. A day later the
            same scores are graded in public.</p>
          <p><Link href="/study" className="text-ink">Read the signal report card →</Link></p>
        </div>
      </section>
    </>
  );
}
