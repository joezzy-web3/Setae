import Link from "next/link";

const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
const when = (t) => new Date(t * 1000).toISOString().replace("T", " ").slice(0, 16) + " UTC";
const LABEL = { dev_sold: ["Developer sold", "solid"], liquidity_pulled: ["Liquidity pulled", "solid"] };
const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function IncidentCard({ inc, chain, showToken = true, tilt = false }) {
  const [label, cls] = LABEL[inc.kind] || [inc.kind, ""];
  const live = chain && chain.onchain;
  return (
    <article className={`sheet p-6 ${tilt ? "tilt-r" : ""}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className={`stamp ${cls}`}>{label}</span>
        <span className="num text-xs text-quiet">{when(inc.at)} · hour {inc.facts.hours_after_launch} after launch</span>
      </div>
      {showToken && (
        <p className="mt-4 font-display text-2xl">
          <Link href={`/token/${inc.mint}`} className="no-underline hover:text-stamp">{inc.facts.token}</Link>
          <span className="num ml-2 text-sm text-quiet">{short(inc.mint)}</span>
        </p>
      )}
      <p className="mt-3 leading-relaxed">{inc.note.text}</p>
      <p className="mt-3 text-xs text-quiet">
        {inc.note.source === "near-ai"
          ? <>Note written by NEAR AI ({inc.note.model}) inside a TEE. Its signature over the exact request and reply was checked against the signing key in NEAR&apos;s attestation report (signer <span className="num">{short(inc.note.proof.signer)}</span>), and every number in it was matched to the facts below.</>
          : <>Template note: the numbers come straight from the watcher&apos;s code.</>}
        {inc.partial_coverage ? " Very busy token: some hours were only partly read." : ""}
      </p>
      <dl className="num mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-xs md:grid-cols-3">
        {Object.entries(inc.facts).filter(([k]) => !["token", "mint", "what_happened"].includes(k)).map(([k, v]) => (
          <div key={k}><dt className="text-quiet">{k.replaceAll("_", " ")}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      <p className="mt-4 text-xs text-quiet">
        Solana: {live
          ? <>alert <a href={acct(live.attestation)} className="text-ink">{short(live.attestation)}</a> is live until {when(live.expiry)}.</>
          : chain && chain.chain_log && chain.chain_log.length ? "the alert was closed when it expired." : "the alert goes on-chain within the hour."}
        {" "}Report hash <span className="num">{inc.report_hash.slice(0, 12)}…</span>
      </p>
    </article>
  );
}
