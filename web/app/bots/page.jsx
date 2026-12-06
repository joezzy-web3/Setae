import rules from "../../data/paper_rules.json";
import addresses from "../../data/addresses.json";
import { paperData } from "../../lib/fastpaper.mjs";

export const dynamic = "force-dynamic";  // fresh on every visit; the data reads below are cached briefly
export const metadata = { title: "Bots and agents - Setae" };
const usd = (v) => `${v < 0 ? "-" : ""}$${Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (v) => (v == null ? "-" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`);
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const BOTS = [["guarded", "Guarded bot", `Buys a scored launch only if the model gave it ${Math.round(rules.min_score * 100)}% or more and Setae has no flag on it. Sells the moment any flag appears, else after ${rules.hold_hours} hours.`],
  ["careful", "Careful bot (added 6 Dec)", `The guarded bot's rules, and it also skips launches that began as a pool funded by their own creator, who can pull all of its liquidity. Its record starts on ${rules.careful_added}.`],
  ["everything", "Buy-everything bot", `Buys every scored launch and sells after ${rules.hold_hours} hours, whatever happens. The baseline.`]];
const Code = ({ children }) => <pre className="num mt-3 overflow-x-auto whitespace-pre bg-surface-2 p-4 text-xs leading-relaxed">{children}</pre>;

export default async function Bots() {
  const { summary, open, trades } = await paperData();
  return (
    <div className="pt-16">
      <p className="label">For bots and agents</p>
      <h1 className="mt-4 max-w-3xl">Plug Setae into your bot.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        Setae is not a sniper. It reads a launch at minute 30, the way its model was tested, and then keeps watching it.
        A bot can ask one question before buying and while holding: is this token ok, worth caution, or blocked?
      </p>

      <section className="mt-14">
        <h2 className="text-2xl">Trading on live quotes</h2>
        <p className="mt-2 max-w-2xl text-sm text-quiet">Three bots, ${rules.stake_usd} a trade. Every buy and every sell is priced from a live Jupiter quote: the amount Jupiter would have filled at that moment, price impact included. Only the transaction is not sent. Rules frozen on {rules.frozen}. {summary ? `Updated ${when(summary.updated)}.` : "First trades on their way."}</p>
        <p className="mt-3 max-w-2xl text-sm text-quiet">How to read the totals: a trade closes early only when Setae flags the token, so until the 24-hour sales begin, the closed trades are the flagged ones, the losers by design. Each total therefore adds the open trades at today&apos;s CoinGecko price, capped at half the pool&apos;s liquidity because a sale cannot take more than the pool holds, before selling costs. The buy-everything bot is the baseline to compare against.</p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {BOTS.map(([k, title, about], i) => {
            const s = summary?.strategies?.[k];
            return (
              <div key={k} className={`sheet p-6 ${i ? "tilt-r" : "tape"}`}>
                <p className="label">{title}</p>
                {s?.all?.staked ? (<>
                  <p className={`mt-2 font-display text-5xl ${s.all.pnl < 0 ? "text-stamp" : ""}`}>{usd(s.all.pnl)}</p>
                  <p className="num mt-1 text-sm text-quiet">{pct(s.all.return)} on {usd(s.all.staked)} · every trade, open ones at today&apos;s price</p>
                  <p className="num mt-3 border-t border-dashed border-line pt-3 text-xs text-quiet">
                    Closed: {s.closed ? `${usd(s.pnl)} on ${s.closed} (${s.wins} wins · ${s.wiped_out} wiped out)` : "none yet"}
                    <br />Open: {s.open_marked.count} worth {usd(s.open_marked.value)} for {usd(s.open_marked.staked)} paid{s.open_marked.of > s.open_marked.count ? ` · ${s.open_marked.of - s.open_marked.count} with no price reading` : ""}
                    {s.next_close_at ? <><br />Next 24-hour sale due {when(s.next_close_at)}</> : null}
                  </p>
                </>) : (<>
                  <p className={`mt-2 font-display text-5xl ${s && s.closed && s.pnl < 0 ? "text-stamp" : ""}`}>{s && s.closed ? usd(s.pnl) : "-"}</p>
                  <p className="num mt-1 text-sm text-quiet">{!s ? "No trades yet"
                    : s.closed ? `${pct(s.return)} on ${usd(s.staked)} staked · ${s.closed} closed · ${s.open} open · ${s.wins} wins · ${s.wiped_out} wiped out`
                    : `No trade closed yet · ${s.open} open${s.next_close_at ? ` · first sale due ${when(s.next_close_at)}` : ""}`}</p>
                </>)}
                <p className="mt-3 text-sm text-quiet">{about}</p>
              </div>
            );
          })}
        </div>
        <div className="sheet mt-6 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="text-left">{["Closed", "Bot", "Token", "Score", "Out of $" + rules.stake_usd, "Why it sold"].map((h) => <th key={h} className="label px-4 py-3 font-normal">{h}</th>)}</tr></thead>
            <tbody>{trades.length ? trades.slice(0, 12).map((t) => (
              <tr key={`${t.strategy}${t.mint}`} className="border-t border-dashed border-line">
                <td className="num px-4 py-2 text-quiet">{when(t.exit_at)}</td>
                <td className="px-4 py-2">{{ guarded: "Guarded", careful: "Careful", everything: "Everything" }[t.strategy] || t.strategy}</td>
                <td className="px-4 py-2"><a href={`/token/${t.mint}`} className="text-ink">{t.name}</a></td>
                <td className="num px-4 py-2">{Math.round(t.score * 100)}%</td>
                <td className={`num px-4 py-2 ${t.pnl < 0 ? "text-stamp" : ""}`}>{usd(t.usd_out)}</td>
                <td className="px-4 py-2 text-quiet">{t.exit_reason}</td>
              </tr>)) : <tr><td colSpan={6} className="px-4 py-6 text-quiet">No closed trades yet: {open.length} open. Trades close on a flag or after {rules.hold_hours} hours.</td></tr>}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-16 grid gap-8 md:grid-cols-2 [&>*]:min-w-0">
        <div className="sheet p-6">
          <p className="label">1 · Guard API</p>
          <p className="mt-3 text-sm text-quiet"><span className="text-ink">block</span>: a watcher incident or a fast liquidity flag. <span className="text-ink">caution</span>: no tested read yet, a weak start, or not watched now. <span className="text-ink">ok</span>: tested read at or above {Math.round(rules.min_score * 100)}%, watched, no flags so far. The model predicts day-2 trading, not safety, so ok is never a safety guarantee: a launch can trade well for 30 minutes and still be pulled later, which is why Setae keeps watching for 48 hours and a bot should keep asking while it holds.</p>
          <Code>{`GET https://setae.vercel.app/api/guard/<mint>

{ "verdict": "block",
  "meaning": "Setae has flagged this token: ...",
  "reasons": ["Flagged: liquidity pulled. ..."],
  "score": 0.88, "rank": 0.91,
  "flags": [{ "kind": "liquidity_pulled", ... }],
  "solana_alert": { "attestation": "8Ao4...", ... } }`}</Code>
        </div>
        <div className="sheet tilt-r p-6">
          <p className="label">2 · MCP server for AI agents</p>
          <p className="mt-3 text-sm text-quiet">Any MCP client that supports remote servers (Streamable HTTP) can add Setae by URL. Tools: guard, read_launch, recent_launches, watcher_flags, peg_status, paper_results.</p>
          <Code>{`https://setae.vercel.app/api/mcp`}</Code>
        </div>
        <div className="sheet p-6 md:col-span-2">
          <p className="label">3 · Straight from Solana, no API</p>
          <p className="mt-3 text-sm text-quiet">Every alert is a Solana Attestation Service record whose nonce is the token&apos;s mint, so a bot can find it from the mint alone. If the account exists, the token is flagged; when the alert expires it is closed. Devnet during the hackathon.</p>
          <Code>{`import { deriveAttestationPda, fetchMaybeAttestation } from "@solana/attestation";
const [pda] = await deriveAttestationPda({
  credential: "${addresses?.credential ?? "<credential>"}",
  schema: "${addresses?.schemas?.status ?? "<status schema>"}",
  nonce: mint });
const flagged = (await fetchMaybeAttestation(rpc, pda)).exists;`}</Code>
        </div>
      </section>

      <section className="mt-16 max-w-3xl text-sm text-quiet">
        <h2 className="text-2xl text-ink">How it protects you, and where it stops</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5">
          <li>Reads start at minute 30 by design: that is the window the model passed its fresh test on, so no bot acts on an untested signal.</li>
          <li>Fast liquidity checks run about every 10 minutes on high-scoring launches and open trades; the full watcher runs hourly. A guard is only as fresh as its last check, so every answer carries its check time.</li>
          <li>A developer who removes all liquidity in one transaction leaves nothing to sell into. The guard protects against that by never buying a flagged token and by selling on slower drains and dumps; the paper results count the losses it could not avoid.</li>
          <li>The bots trade on live quotes without sending transactions, so their record is real market prices with no funds at risk. A live bot would also pay network fees (fractions of a cent) and could fill a little worse if the price moves between quote and send. Not financial advice.</li>
        </ul>
      </section>
    </div>
  );
}
