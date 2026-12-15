import rules from "../../data/peg_rules.json";
import assets from "../../data/peg_assets.json";
import { pegData } from "../../lib/peg.mjs";
import PegList from "../../components/PegList";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export const metadata = { title: "Peg watch - Setae" };
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const KIND = { off_peg: "Off peg", price_drift: "Price drift", liquidity_drop: "Liquidity drop" };

export default async function Peg() {
  const { latest, state, incidents } = await pegData();
  const byMint = Object.fromEntries(Object.entries(state).map(([m, s]) => [m, s]));
  const live = Object.values(state).filter((s) => s.onchain).length;
  const updated = latest.updated ? when(latest.updated) : null;
  const rows = assets.map((a) => {
    const row = latest.assets?.[a.id], r = row?.last, st = byMint[a.mint];
    return { ...a, limit: a.class === "stablecoin" ? rules.stable_off_peg : rules.price_drift, price: r?.price ?? null, ref: r?.ref ?? null,
      gap: r?.gap ?? null, reserve: r?.reserve ?? null, cost: r?.sell_cost ?? null, hist: row?.history || [],
      alert: st?.onchain ? { attestation: st.onchain.attestation, reason: st.onchain.reason } : null };
  });
  return (
    <div className="pt-16">
      <p className="label">Peg &amp; depth watch</p>
      <h1 className="mt-4 max-w-3xl">Is it what it says it is, on Solana?</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        Memecoins are not the only long tail. Every 3 hours Setae checks {assets.length} stablecoins, tokenized stocks and real-world assets on Solana, every xStock with
        $100,000 or more of Solana liquidity included: does the onchain price hold, how much liquidity is really there, and what would a $10,000 sell cost.
        When a frozen rule trips, an alert goes on Solana (devnet during the hackathon).
      </p>
      <p className="num mt-3 text-sm text-quiet">Stablecoins alert at {(rules.stable_off_peg * 100).toFixed(1)}% from $1.00; stocks and RWAs at {(rules.price_drift * 100).toFixed(0)}% from CoinGecko&apos;s market price. {updated ? `Last reading ${updated}` : "First reading on its way."} · {live} live alert{live === 1 ? "" : "s"} on Solana</p>

      <section className="mt-12">
        <PegList rows={rows} />
      </section>

      <section className="mt-16 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-2xl">Alerts so far</h2>
          <div className="mt-6 space-y-4">
            {incidents.length ? incidents.slice(0, 30).map((x) => (
              <div key={x.report_hash} className="sheet p-5">
                <div className="flex flex-wrap items-center gap-3"><span className="stamp solid">{KIND[x.kind] || x.kind}</span><span className="font-display text-lg">{x.facts.asset}</span><span className="num text-xs text-quiet">{when(x.at)}</span></div>
                <p className="mt-3">{x.note.text}</p>
                <p className="mt-2 text-xs text-quiet">{x.note.source === "near-ai" ? `Note by NEAR AI (${x.note.model}), signature checked against NEAR's attestation report, numbers matched to the reading.` : "Template note from the reading."} Report hash <span className="num">{x.report_hash.slice(0, 12)}…</span></p>
              </div>)) : <div className="sheet p-6 text-quiet">No alerts yet. Quiet hours are the expected result for most of these assets; the table above shows every reading.</div>}
          </div>
        </div>
        <aside className="space-y-8 text-sm">
          <div className="sheet tape p-6 text-quiet">
            <p className="label">The rules, frozen on {rules.frozen}</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li><span className="text-ink">Off peg:</span> a stablecoin&apos;s Solana sell price is {(rules.stable_off_peg * 100).toFixed(1)}% or more from $1.00.</li>
              <li><span className="text-ink">Price drift:</span> a tokenized stock or RWA sells {(rules.price_drift * 100).toFixed(0)}% or more away from CoinGecko&apos;s market price.</li>
              <li><span className="text-ink">Liquidity drop:</span> Solana liquidity falls below half of its median over the last {rules.baseline_readings} readings.</li>
              <li>An alert closes after {rules.clear_after_readings} clean readings in a row, or after {rules.alert_max_days} days.</li>
            </ul>
          </div>
          <div className="sheet tilt-r p-6 text-quiet">
            <p className="label">Where the numbers come from</p>
            <p className="mt-3">Solana sell price: what selling about $1,000 actually fetches, from a live Jupiter quote into USDC, so one odd trade cannot trip an alert. Market price: CoinGecko&apos;s price for the same token across all its markets. Liquidity: CoinGecko onchain data for the token&apos;s Solana pools. $10k sell cost: how much worse a $10,000 sell does than a $1,000 sell. For a tokenized stock this is the token&apos;s market, not the exchange-listed share.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}
