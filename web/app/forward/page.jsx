import addresses from "../../data/addresses.json";
import selftest from "../../data/selftest.json";

export const metadata = { title: "Forward test - Tailproof" };
const tx = (s) => `https://explorer.solana.com/tx/${s}?cluster=devnet`;
const acct = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;

export default function Forward() {
  return (
    <div className="pt-16">
      <p className="label">Forward test</p>
      <h1 className="mt-4 max-w-3xl">Scores go on Solana before the outcome exists.</h1>
      <p className="mt-6 max-w-2xl text-lg text-quiet">
        From 6 December, every hour, new Solana launches are scored with the frozen model. Each day&apos;s scores are
        hashed into one Merkle root and attested on Solana. When a launch&apos;s day 2 ends, it is graded in public here,
        misses included.
      </p>
      <section className="mt-16 rounded-[var(--radius-lg)] border border-dashed border-line-strong p-6 text-quiet">
        Daily roots and the live calibration table appear here once the first day is complete.
      </section>
      {addresses && (
        <section className="mt-16">
          <h2 className="text-2xl">On-chain records</h2>
          <dl className="mt-6 grid gap-px overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line text-sm">
            {[["Issuer", addresses.issuer], ["Credential", addresses.credential], ["Daily root schema", addresses.schemas.daily],
              ["Token status schema", addresses.schemas.status]].map(([k, v]) => (
              <div key={k} className="grid gap-1 bg-surface px-4 py-3 md:grid-cols-[220px_1fr]">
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
