import rules from "../../data/peg_rules.json";
import assets from "../../data/peg_assets.json";
import { pegData } from "../../lib/peg.mjs";

export const revalidate = 300;
export const metadata = { title: "Peg watch - Setae" };
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const price = (v) => (v == null ? "-" : v < 2 ? `$${v.toFixed(4)}` : `$${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
const usd0 = (v) => (v == null ? "-" : `$${Math.round(v).toLocaleString()}`);
const gapS = (g) => `${g >= 0 ? "+" : ""}${(g * 100).toFixed(2)}%`;
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const KIND = { off_peg: "Off peg", price_drift: "Price drift", liquidity_drop: "Liquidity drop" };
const GROUPS = [
  ["stablecoin", "Stablecoins", "Should trade at $1.00 in their Solana pools.", "On peg", "Off peg"],
  ["stock", "Tokenized stocks", "Should trade on Solana near CoinGecko's market price for the same token.", "In line", "Drifting"],
  ["rwa", "Real-world assets", "Tokenized gold and treasuries, compared the same way.", "In line", "Drifting"],
];

// The gap over the last readings, with the alert band shaded.
function Spark({ hist, limit }) {
  if (!hist?.length) return <span className="text-quiet">-</span>;
  const W = 120, H = 28, top = Math.max(limit * 1.6, ...hist.map((h) => Math.abs(h[1])));
  const y = (g) => H / 2 - (g / top) * (H / 2 - 2);
  const pts = hist.map((h, i) => `${(hist.length === 1 ? W : (i / (hist.length - 1)) * W).toFixed(1)},${y(h[1]).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-7 w-28" aria-label={`Gap over the last ${hist.length} hours`}>
      <rect x="0" y={y(limit)} width={W} height={y(-limit) - y(limit)} fill="var(--text)" fillOpacity=".07" />
      <line x1="0" x2={W} y1={H / 2} y2={H / 2} stroke="var(--text)" strokeOpacity=".3" strokeDasharray="2 2" strokeWidth=".6" />
      <polyline points={pts} fill="none" stroke="var(--text)" strokeWidth="1.2" />
    </svg>
  );
}

export default async function Peg() {
  const { latest, state, incidents } = await pegData();
  const byMint = Object.fromEntries(Object.entries(state).map(([m, s]) => [m, s]));
  const live = Object.values(state).filter((s) => s.onchain).length;
  const updated = latest.updated ? when(latest.updated) : null;
  return (
    <div className="pt-16">
      <p className="label">Peg &amp; depth watch</p>
      <h1 className="mt-4 max-w-3xl">Is it what it says it is, on Solana?</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        Memecoins are not the only long tail. Every hour Setae checks {assets.length} stablecoins, tokenized stocks and real-world
        assets on Solana: does the onchain price hold, how much liquidity is really there, and what would a $10,000 sell cost.
        When a frozen rule trips, an alert goes on Solana.
      </p>
      <p className="num mt-3 text-sm text-quiet">{updated ? `Last reading ${updated}` : "First reading on its way."} · {live} live alert{live === 1 ? "" : "s"} on Solana</p>

      {GROUPS.map(([cls, title, about, okLabel, badLabel]) => {
        const list = assets.filter((a) => a.class === cls);
        const limit = cls === "stablecoin" ? rules.stable_off_peg : rules.price_drift;
        return (
          <section key={cls} className="mt-14">
            <h2 className="text-2xl">{title}</h2>
            <p className="mt-1 text-sm text-quiet">{about} Alert at {(limit * 100).toFixed(1)}% or more.</p>
            <div className="sheet mt-5 overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead><tr className="text-left">
                  {["Asset", "Solana price", cls === "stablecoin" ? "Peg" : "Market price", "Gap", "Last 72h", "Solana liquidity", "$10k sell costs", "Solana alert"].map((h, i) =>
                    <th key={h} className={`label px-4 py-3 font-normal ${i > 0 && i !== 4 && i !== 7 ? "text-right" : ""}`}>{h}</th>)}
                </tr></thead>
                <tbody>{list.map((a) => {
                  const row = latest.assets?.[a.id], r = row?.last, st = byMint[a.mint];
                  const bad = r && Math.abs(r.gap) >= limit;
                  return (
                    <tr key={a.id} className="border-t border-dashed border-line align-middle">
                      <td className="px-4 py-3"><div className="font-display">{a.symbol}</div><div className="text-xs text-quiet">{a.name}</div></td>
                      <td className="num px-4 py-3 text-right">{price(r?.price)}</td>
                      <td className="num px-4 py-3 text-right text-quiet">{r ? price(r.ref) : "-"}</td>
                      <td className="num whitespace-nowrap px-4 py-3 text-right">{r ? <><span className={bad ? "text-stamp" : ""}>{gapS(r.gap)}</span> <span className={`stamp ml-1 !text-[10px] ${bad ? "solid" : "ink"}`}>{bad ? badLabel : okLabel}</span></> : "-"}</td>
                      <td className="px-4 py-3"><Spark hist={row?.history} limit={limit} /></td>
                      <td className="num px-4 py-3 text-right">{usd0(r?.reserve)}</td>
                      <td className="num px-4 py-3 text-right">{r?.sell_cost == null ? <span className="text-quiet">no quote</span> : `${(r.sell_cost * 100).toFixed(2)}%`}</td>
                      <td className="px-4 py-3 text-xs">{st?.onchain ? <a href={acct(st.onchain.attestation)} className="text-stamp">● {st.onchain.reason.split(",").map((k) => KIND[k] || k).join(", ")}</a> : <span className="text-quiet">none</span>}</td>
                    </tr>);
                })}</tbody>
              </table>
            </div>
          </section>
        );
      })}

      <section className="mt-16 grid gap-10 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-2xl">Alerts so far</h2>
          <div className="mt-6 space-y-4">
            {incidents.length ? incidents.slice(0, 30).map((x) => (
              <div key={x.report_hash} className="sheet p-5">
                <div className="flex flex-wrap items-center gap-3"><span className="stamp solid">{KIND[x.kind] || x.kind}</span><span className="font-display text-lg">{x.facts.asset}</span><span className="num text-xs text-quiet">{when(x.at)}</span></div>
                <p className="mt-3">{x.note.text}</p>
                <p className="mt-2 text-xs text-quiet">{x.note.source === "near-ai" ? `Note by NEAR AI (${x.note.model}), TEE signature checked, numbers matched to the reading.` : "Template note from the reading."} Report hash <span className="num">{x.report_hash.slice(0, 12)}…</span></p>
              </div>)) : <div className="sheet p-6 text-quiet">No alerts yet. Quiet hours are the expected result for most of these assets; the table above shows every reading.</div>}
          </div>
        </div>
        <aside className="space-y-8 text-sm">
          <div className="sheet tape p-6 text-quiet">
            <p className="label">The rules, frozen on {rules.frozen}</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              <li><span className="text-ink">Off peg:</span> a stablecoin&apos;s Solana price is {(rules.stable_off_peg * 100).toFixed(1)}% or more from $1.00.</li>
              <li><span className="text-ink">Price drift:</span> a tokenized stock or RWA trades {(rules.price_drift * 100).toFixed(0)}% or more away from CoinGecko&apos;s market price.</li>
              <li><span className="text-ink">Liquidity drop:</span> Solana liquidity falls below half of its median over the last {rules.baseline_readings} readings.</li>
              <li>An alert closes after {rules.clear_after_readings} clean readings in a row, or after {rules.alert_max_days} days.</li>
            </ul>
          </div>
          <div className="sheet tilt-r p-6 text-quiet">
            <p className="label">Where the numbers come from</p>
            <p className="mt-3">Solana price and liquidity: CoinGecko onchain data for each token&apos;s Solana pools. Market price: CoinGecko&apos;s price for the same token across all its markets. Sell cost: a live Jupiter quote for selling $10,000 into USDC, fees and price impact included. For a tokenized stock this is the token&apos;s market, not the exchange-listed share.</p>
          </div>
        </aside>
      </section>
      <p className="mt-10 text-sm text-quiet">Data by Coingecko API.</p>
    </div>
  );
}
