import addresses from "../../data/addresses.json";
import selftest from "../../data/selftest.json";
import { forwardData, modelBLive } from "../../lib/forward.mjs";
import ForwardScoreboard from "../../components/ForwardScoreboard";
import { headSha } from "../../lib/repo.mjs";
import VerifyRoot from "../../components/VerifyRoot";
import ScoredLaunches from "../../components/ScoredLaunches";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly

export const metadata = { title: "Forward test - Setae" };
const tx = (s) => `https://explorer.solana.com/tx/${s}?cluster=devnet`;
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

const PADS = { "pump-fun": "pump.fun", pumpswap: "PumpSwap", "meteora-dbc": "Meteora DBC", "meteora-damm-v2": "Meteora DAMM v2",
  "bags-fm": "Bags", "raydium-launchlab": "Raydium LaunchLab", raydium: "Raydium", stonkfun: "stonk.fun" };

// AUC needs launches on both sides; from one or two survivors it only says where those few ranked.
const alive = (c) => Math.round(c.base_rate * c.graded);
const canRank = (c) => alive(c) >= 5 && c.graded - alive(c) >= 5;

export default async function Forward() {
  const [{ calibration: cal, rows, launches }, sha, mb] = await Promise.all([forwardData(), headSha(), modelBLive().catch(() => null)]);
  const total = rows.reduce((s, r) => s + r.scored, 0);
  return (
    <div className="pt-16">
      <p className="label">Forward test</p>
      <h1 className="mt-4 max-w-3xl">Scores go on Solana before the outcome exists.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        From 6 December, every hour, new Solana launches are scored with the frozen model. Each day&apos;s scores are
        hashed into one Merkle root and attested on Solana devnet. When a launch&apos;s day 2 ends, it is graded in public here,
        misses included.
      
      </p>
      <p className="mt-3 max-w-2xl text-sm text-quiet">
        Which launches: every hour, the newest pools on pump.fun, PumpSwap and Meteora DAMM v2 (about 20 per venue) paired with SOL or USDC,
        1 to 2 hours old, with at least 20 trades from 10 wallets in their first 30 minutes. A launch too busy to read in full is logged, not scored,
        because the model was only tested on complete windows. The root commits each score with its launch time, venue, features and model file.</p>
      <ForwardScoreboard cal={cal} />

      <section className="mt-16 grid gap-8 md:grid-cols-[1fr_1.4fr]">
        <div className="sheet tape p-6">
          <p className="label">Scored so far</p>
          <p className="mt-2 font-display text-6xl">{total.toLocaleString()}</p>
          <p className="mt-2 text-sm text-quiet">launches scored live from their first 30 minutes, by the frozen model. 5 December is a warm-up; the official test counts from 6 December (UTC).</p>
        </div>
        <div className="sheet tilt-r p-6">
          <p className="label">Graded so far</p>
          {cal && cal.auc_model !== undefined ? (
            <>
              {canRank(cal) ? (
                <>
                  <p className="mt-2 font-display text-4xl">{cal.auc_model.toFixed(2)} <span className="text-quiet">vs volume</span> {cal.auc_volume.toFixed(2)}</p>
                  <p className="num mt-2 text-sm text-quiet">{cal.graded} graded · lift {cal.lift >= 0 ? "+" : ""}{cal.lift} ({cal.lift_95[0]} to {cal.lift_95[1]}) · base rate {Math.round(cal.base_rate * 100)}%</p>
                  {cal.all_graded && <p className="num mt-1 text-xs text-quiet">From 6 Dec, full reads. All {cal.all_graded.graded} graded: {cal.all_graded.auc_model.toFixed(2)} vs {cal.all_graded.auc_volume.toFixed(2)}.</p>}
                </>
              ) : (
                <>
                  <p className="mt-2 font-display text-4xl">{alive(cal)} <span className="text-quiet">of</span> {cal.graded} <span className="text-quiet">kept trading</span></p>
                  <p className="mt-2 text-sm text-quiet">Too few survivors to rank the calls yet. The ranking score (AUC) shows from 5.</p>
                </>
              )}
              <table className="num mt-4 w-full text-sm">
                <thead><tr className="text-left text-quiet"><th className="font-normal">Score</th><th className="text-right font-normal">Actually traded day 2</th><th className="text-right font-normal">Launches</th></tr></thead>
                <tbody>{cal.buckets.map((b) => <tr key={b.bucket} className="border-t border-dashed border-line"><td className="py-1">{b.bucket}</td><td className="text-right">{Math.round(b.actual * 100)}%</td><td className="text-right">{b.n}</td></tr>)}</tbody>
              </table>
            </>
          ) : (
            <p className="mt-3 text-quiet">Grading starts 48 hours after the first scores: a launch&apos;s day 2 has to finish before it can be checked. Misses will be shown here too.</p>
          )}
        </div>
      </section>

      {mb?.early_6h?.auc_model_b != null ? (
        <section className="mt-16">
          <h2 className="text-2xl">Model B: rug risk <span className="text-quiet">· on trial until 15 Dec</span></h2>
          <div className="sheet mt-6 p-6">
            <p className="label">Early look, 6 hours after launch</p>
            <p className="mt-2 font-display text-4xl">{mb.early_6h.auc_model_b.toFixed(2)} <span className="text-quiet">vs launchpad alone</span> {mb.early_6h.auc_launchpad.toFixed(2)}</p>
            <p className="num mt-2 text-sm text-quiet">{mb.early_6h.launches} test launches · {mb.early_6h.rugs} rugs{mb.full_48h?.launches ? ` · 48-hour result so far: ${mb.full_48h.auc_model_b?.toFixed(2) ?? "-"} vs ${mb.full_48h.auc_launchpad?.toFixed(2) ?? "-"} (${mb.full_48h.launches} launches)` : ""}</p>
            <p className="mt-3 text-sm text-quiet">Frozen 9 Dec, tested only on later launches. Pass or fail on 15 Dec, <a href="https://github.com/joezzy-web3/Setae/blob/main/prereg_model_b.md" target="_blank" rel="noopener" className="underline">rules set in advance</a>.</p>
          </div>
        </section>
      ) : null}

      {cal?.by_launchpad?.length ? (
        <section className="mt-16">
          <h2 className="text-2xl">Still trading on day 2, by launchpad</h2>
          <div className="sheet mt-6 overflow-x-auto">
            <table className="num w-full text-sm">
              <thead><tr className="text-left"><th className="label px-4 py-3 font-normal">Launchpad</th><th className="label px-4 py-3 text-right font-normal">Still trading</th><th className="label px-4 py-3 text-right font-normal">Avg score</th><th className="label px-4 py-3 text-right font-normal">Launches</th></tr></thead>
              <tbody>{cal.by_launchpad.map((b) => (
                <tr key={b.launchpad} className="border-t border-dashed border-line">
                  <td className="px-4 py-3">{PADS[b.launchpad] || b.launchpad}</td>
                  <td className="px-4 py-3 text-right">{Math.round(b.still_trading * 100)}%</td>
                  <td className="px-4 py-3 text-right text-quiet">{Math.round(b.mean_score * 100)}%</td>
                  <td className="px-4 py-3 text-right">{b.n}</td>
                </tr>))}</tbody>
            </table>
          </div>
          <p className="mt-3 text-sm text-quiet">Graded launches from 6 Dec, grouped by where each launch started. Scores rank launches; they are not chances.</p>
        </section>
      ) : null}

      {launches.length ? (
        <section className="mt-16">
          <h2 className="text-2xl">Every scored launch</h2>
          <ScoredLaunches launches={launches} />
        </section>
      ) : null}

      <section className="mt-16">
        <h2 className="text-2xl">Daily roots on Solana</h2>
        <div className="sheet mt-6 overflow-x-auto">
          <table className="num w-full min-w-[640px] text-sm">
            <thead><tr className="text-left"><th className="label px-4 py-3 font-normal">Day (UTC)</th><th className="label px-4 py-3 text-right font-normal">Scored</th><th className="label px-4 py-3 font-normal">Merkle root</th><th className="label px-4 py-3 font-normal">Attestation</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.date} className="border-t border-dashed border-line">
                <td className="px-4 py-3">{r.date}</td>
                <td className="px-4 py-3 text-right">{r.scored}</td>
                <td className="px-4 py-3">{r.root ? `${r.root.root.slice(0, 12)}…` : <span className="text-quiet">day not closed yet</span>}</td>
                <td className="px-4 py-3">{r.root?.attest_tx ? <a href={tx(r.root.attest_tx)}>on Solana ↗</a> : <span className="text-quiet">-</span>}</td>
              </tr>))}</tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-quiet">Each root commits to every score of that day before any of those launches reached day 2. Data provided by <a href="https://www.coingecko.com" target="_blank" rel="noopener" className="underline">CoinGecko</a>.</p>
      </section>
      {sha && rows.some((r) => r.scored) && (
        <section id="check" className="mt-16 scroll-mt-6">
          <h2 className="text-2xl">Check a day yourself</h2>
          <p className="mt-2 max-w-2xl text-sm text-quiet">Don't take the table's word for it. Pick a day and your browser rebuilds its Merkle root from the committed scores, then compares it with the root file and with the record on Solana. From the command line: <span className="num text-ink">python forward.py verify DATE</span> and <span className="num text-ink">node sas/verify_root.mjs DATE</span>.</p>
          <VerifyRoot sha={sha} addresses={addresses} days={rows.filter((r) => r.scored).map((r) => ({ date: r.date, scored: r.scored, hasRoot: !!r.root }))} />
        </section>
      )}
      {addresses && (
        <section className="mt-16">
          <h2 className="text-2xl">On-chain records</h2>
          <dl className="sheet tape mt-8 grid text-sm">
            {[["Issuer", addresses.issuer], ["Credential", addresses.credential], ["Daily root schema", addresses.schemas.daily],
              ["Token status schema", addresses.schemas.status]].map(([k, v]) => (
              <div key={k} className="grid gap-1 border-t border-dashed border-line px-4 py-3 first:border-t-0 md:grid-cols-[220px_1fr]">
                <dt className="text-quiet">{k}</dt>
                <dd className="num break-all"><a href={acct(v)}>{v}</a></dd>
              </div>
            ))}
          </dl>
          {selftest && (
            <p className="mt-4 text-sm text-quiet">
              Self-test: a status record was <a href={tx(selftest.issue_tx)} className="text-ink">issued</a>, read back, and{" "}
              <a href={tx(selftest.revoke_tx)} className="text-ink">revoked</a> on devnet.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
