import Link from "next/link";
import GeckoLoop from "../components/GeckoLoop";
import MintSearch from "../components/MintSearch";
import card from "../data/report_card.json";

const count = (word) => Object.values(card.signals).filter((s) => s.verdict.startsWith(word)).length;

export default function Home() {
  const holds = Object.values(card.signals).filter((s) => s.verdict.includes("24h and 7d")).length;
  const noise = count("NO SIGNAL") + count("UNSTABLE") + count("ARTIFACT");
  return (
    <>
      <section className="grid items-center gap-10 pt-16 md:grid-cols-[1.15fr_1fr] md:pt-24">
        <div className="fade-in">
          <p className="label mb-6">A study of {card.meta.tokens.toLocaleString()} Solana launches</p>
          <h1>Most launch checks were never tested. We tested them.</h1>
          <p className="mt-6 max-w-xl text-lg text-quiet">
            Tailproof measures which signals from a token&apos;s first 30 minutes actually tell you whether anyone
            will still be trading it tomorrow, and publishes how often it is wrong.
          </p>
          <div className="mt-10 max-w-xl"><MintSearch /></div>
        </div>
        <GeckoLoop className="mx-auto w-full max-w-md fade-in" />
      </section>

      <section className="mt-24 grid gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line grid-cols-2 md:grid-cols-4">
        {[
          [card.meta.tokens.toLocaleString(), "real launches studied, from first trade to day 8"],
          [String(holds), "signals that held up under every definition we tried"],
          [String(noise), "popular signals that were coin flips, unstable, or an artifact"],
          ["0", `times the mint/freeze authority check fired, out of ${card.meta.tokens.toLocaleString()}`],
        ].map(([n, text]) => (
          <div key={text} className="bg-surface p-6">
            <div className="num text-4xl text-ink">{n}</div>
            <p className="mt-2 text-sm text-quiet">{text}</p>
          </div>
        ))}
      </section>

      <section className="mt-24 grid gap-10 md:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl">Proof, not vibes</h2>
        <div className="space-y-5 text-quiet">
          <p>Rug checkers score tokens with weights someone chose. Tailproof learns nothing it cannot test: every signal is
            measured on launches the model never saw, and the verdicts that failed are shown, not hidden.</p>
          <p>Every day, the scores are committed on Solana before anyone knows how those tokens turned out. A day later the
            same scores are graded in public.</p>
          <p><Link href="/study" className="text-ink">Read the signal report card →</Link></p>
        </div>
      </section>
    </>
  );
}
