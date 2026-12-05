import Link from "next/link";
import { ChevronDown } from "lucide-react";

const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const LABEL = { dev_sold: "Developer sold", linked_sold: "Dev-linked wallets sold", liquidity_pulled: "Liquidity pulled" };
const main = (a) => `https://explorer.solana.com/${a.length > 60 ? "tx" : "address"}/${a}`;
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const amountOf = (inc) => inc.facts.liquidity_removed || inc.facts.developer_sold || inc.facts.linked_wallets_sold || "";
export const shareOf = (inc) => inc.facts.share_of_pool_liquidity_removed || inc.facts.share_of_all_selling || "";

// A collapsible incident: the vitals stay visible, the note, proof and Solana record open below.
// `chain` is { live: {attestation, expiry} | null, closed: bool } for this token.
export default function IncidentCard({ inc, chain, showToken = true, open, onToggle }) {
  const live = chain?.live;
  const shareLabel = inc.kind === "liquidity_pulled" ? "of the pool" : "of all selling";
  return (
    <details className="group sheet" open={open} onToggle={onToggle ? (e) => onToggle(e.currentTarget.open) : undefined}>
      <summary className="flex cursor-pointer list-none items-start gap-4 p-5 [&::-webkit-details-marker]:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-stamp">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="stamp solid">{LABEL[inc.kind] || inc.kind}</span>
            {showToken && <span className="font-display text-xl">{inc.facts.token}</span>}
            {showToken && <span className="num text-xs text-quiet">{short(inc.mint)}</span>}
          </div>
          <p className="num mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span><span className="text-ink">{amountOf(inc)}</span></span>
            <span><span className="text-ink">{shareOf(inc)}</span> <span className="text-quiet">{shareLabel}</span></span>
            <span className="text-quiet">hour {inc.facts.hours_after_launch}</span>
            <span className="text-quiet">scored {inc.facts.setae_score_at_minute_30} at minute 30</span>
            <span className={live ? "text-stamp" : "text-quiet"}>{live ? "● alert live on Solana" : chain?.closed ? "alert closed" : "alert pending"}</span>
          </p>
        </div>
        <ChevronDown size={18} strokeWidth={1.75} className="mt-1 shrink-0 text-quiet transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="border-t border-dashed border-line px-5 pb-5 pt-4">
        <p className="num text-xs text-quiet">{when(inc.at)}</p>
        <p className="mt-2 leading-relaxed">{inc.note.text}</p>
        <p className="mt-3 text-xs text-quiet">
          {inc.note.source === "near-ai"
            ? <>Note written by NEAR AI ({inc.note.model}). Its signature over the exact request and reply recovers to {inc.note.proof.signature_kind === "provider_tee" ? "the model enclave's key" : "NEAR AI's gateway key"} (<span className="num">{short(inc.note.proof.signer)}</span>) listed in the attestation report NEAR returned for our nonce; the hardware quote in that report is not re-verified here. Every number in the note appears in the facts below.</>
            : <>Template note: the numbers come straight from the watcher&apos;s code.</>}
          {inc.partial_coverage ? " Very busy token: some hours were only partly read." : ""}
        </p>
        {inc.evidence?.length > 0 && (
          <div className="mt-4 text-xs">
            <p className="label">Linked wallets that sold</p>
            <ul className="num mt-2 space-y-1">{inc.evidence.map((e) => (
              <li key={e.wallet}><a href={main(e.wallet)} className="text-ink">{short(e.wallet)}</a>{" "}
                <span className="text-quiet">{e.how === "sol" ? "got its first SOL from the developer" : e.how === "shared_funder" ? "got its first SOL from the same wallet that funded the developer" : "received this token from the developer"}</span>
                {e.tx && <> · <a href={main(e.tx)} className="text-quiet underline">proof</a></>}</li>))}</ul>
          </div>
        )}
        <dl className="num mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-xs md:grid-cols-3">
          {Object.entries(inc.facts).filter(([k]) => !["token", "mint", "what_happened"].includes(k)).map(([k, v]) => (
            <div key={k}><dt className="text-quiet">{k.replaceAll("_", " ")}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-quiet">
          Solana: {live
            ? <>alert <a href={acct(live.attestation)} className="text-ink">{short(live.attestation)}</a> is live until {when(live.expiry)}.</>
            : chain?.closed ? "the alert was closed when it expired." : "the alert goes on-chain within the hour."}
          {" "}Report hash <span className="num">{inc.report_hash.slice(0, 12)}…</span>
          {showToken && <> · <Link href={`/token/${inc.mint}`} className="text-ink">Launch read</Link></>}
        </p>
      </div>
    </details>
  );
}
