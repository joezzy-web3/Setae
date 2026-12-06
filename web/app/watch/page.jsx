import rules from "../../data/watch_rules.json";
import addresses from "../../data/addresses.json";
import { watchData } from "../../lib/watch.mjs";
import IncidentList from "../../components/IncidentList";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export const metadata = { title: "Watcher - Setae" };
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

export default async function Watch() {
  const { state, incidents } = await watchData();
  const now = Date.now() / 1000;
  const watching = Object.values(state).filter((s) => now < s.t0 + rules.watch_hours * 3600).length;
  const live = Object.values(state).filter((s) => s.onchain).length;
  const chains = Object.fromEntries(Object.entries(state).filter(([, s]) => s.incidents?.length).map(([m, s]) =>
    [m, { live: s.onchain ? { attestation: s.onchain.attestation, expiry: s.onchain.expiry } : null, closed: !s.onchain && (s.chain_log || []).length > 0 }]));
  return (
    <div className="pt-16">
      <p className="label">Watcher</p>
      <h1 className="mt-4 max-w-3xl">When a developer sells or the liquidity leaves, it goes on the record.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        Every launch Setae scores is watched for {rules.watch_hours} hours. If its developer sells, directly or through wallets
        the developer funded, or its liquidity is pulled, the watcher writes up what happened in numbers and puts an alert for that token on Solana (devnet during the hackathon),
        where any app or bot can read it.
      </p>
      <a href="https://t.me/setae_alerts" target="_blank" rel="noopener" className="mt-6 inline-block border border-[var(--text)] bg-surface px-4 py-2 text-sm no-underline shadow-[3px_3px_0_var(--text)] hover:-translate-y-px">Get alerts on Telegram ↗</a>
      <section className="mt-16 grid gap-8 md:grid-cols-3">
        <div className="sheet tape p-6"><p className="label">Watching now</p><p className="mt-2 font-display text-6xl">{watching}</p><p className="mt-2 text-sm text-quiet">launches under {rules.watch_hours} hours old</p></div>
        <div className="sheet tilt-r p-6"><p className="label">Incidents</p><p className="mt-2 font-display text-6xl">{incidents.length}</p><p className="mt-2 text-sm text-quiet">since 5 December</p></div>
        <div className="sheet p-6"><p className="label">Live alerts on Solana</p><p className="mt-2 font-display text-6xl">{live}</p><p className="mt-2 text-sm text-quiet">each closes after {rules.alert_days} days</p></div>
      </section>

      <section className="mt-16 grid gap-8 md:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="text-2xl">Incidents</h2>
          <div className="mt-6">
            <IncidentList incidents={incidents} chains={chains} />
          </div>
        </div>
        <aside className="space-y-8">
          <div className="sheet tape p-6 text-sm">
            <p className="label">The rules, frozen on {rules.frozen}</p>
            <ul className="mt-4 space-y-3">
              <li><span className="stamp solid">Developer sold</span><p className="mt-2 text-quiet">The developer wallet sells <span className="num text-ink">${rules.dev_sold_usd.toLocaleString()}</span> or more between minute {rules.watch_starts_min} and hour {rules.watch_hours}.</p></li>
              <li><span className="stamp solid">Dev-linked wallets sold</span><p className="mt-2 text-quiet">Wallets linked to the developer sell <span className="num text-ink">${rules.linked_sold_usd.toLocaleString()}</span> or more. A wallet is linked if the developer sent it this token, paid for its very first SOL, or the same private wallet funded both of them. Sellers of <span className="num text-ink">${rules.link_check_min_usd}</span> or more are traced, biggest first.</p></li>
              <li><span className="stamp solid">Liquidity pulled</span><p className="mt-2 text-quiet">Removals add up to <span className="num text-ink">${rules.liquidity_removed_usd.toLocaleString()}</span> or more and at least <span className="num text-ink">{Math.round(rules.liquidity_removed_share * 100)}%</span> of the liquidity in the token&apos;s PumpSwap and Meteora DAMM v2 pools, the pools CoinGecko reports liquidity events for. Pulls on other venues are not seen.</p></li>
            </ul>
          </div>
          <div className="sheet p-6 text-sm text-quiet">
            <p className="label">Reading an alert on Solana</p>
            <p className="mt-3">Each alert is a <span className="text-ink">setae-token-status</span> attestation whose nonce is the token&apos;s mint, so its address can be worked out from the mint alone. It holds the reason and a hash of the incident report on this page. Closing it revokes it.</p>
            {addresses && <p className="mt-3">Schema <a href={acct(addresses.schemas.status)} className="num text-ink break-all">{addresses.schemas.status}</a></p>}
          </div>
          <div className="sheet tilt-r p-6 text-sm text-quiet">
            <p className="label">Why the notes can be trusted</p>
            <p className="mt-3">The numbers are computed by the watcher&apos;s code from CoinGecko data. A NEAR AI note is kept only if its signature over the exact request and reply recovers to a key in NEAR&apos;s attestation report, it has no links or markup, and every number in it appears in those facts. Otherwise a plain template note is used, so a note never says more than the data does.</p>
          </div>
        </aside>
      </section>
    </div>
  );
}
