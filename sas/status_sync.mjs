// Puts the watcher's alerts on Solana (devnet): one live "setae-token-status" attestation per flagged
// token, with the mint as nonce so anyone can find it. Re-issued if a new incident changes it,
// closed (revoked) when the alert expires. Reads and updates data/watch/state.json.
import fs from "node:fs";

export async function sync(state, ops, now) {
  const counts = { issued: 0, closed: 0, failed: 0 };
  for (const [mint, st] of Object.entries(state)) {
    const d = st.desired, o = st.onchain;
    st.chain_log ??= [];
    try {
      if (o && (o.expiry <= now || !d || o.reason !== d.reason || o.report_hash !== d.report_hash)) {
        const r = await ops.revoke(o.attestation);
        st.chain_log.push({ action: "closed", at: now, attestation: o.attestation, tx: r.signature });
        st.onchain = null; counts.closed++;
      }
      if (d && !st.onchain && d.expiry > now) {
        const r = await ops.attest(mint, { mint, status: d.status, reason: d.reason, report_hash: d.report_hash }, d.expiry);
        st.onchain = { attestation: r.attestation, reason: d.reason, report_hash: d.report_hash, expiry: d.expiry, tx: r.signature, at: now };
        st.chain_log.push({ action: "issued", at: now, attestation: r.attestation, tx: r.signature, reason: d.reason });
        counts.issued++;
      }
    } catch (e) { counts.failed++; console.log(`status ${mint.slice(0, 6)}: ${String(e.message).slice(0, 160)}`); }
  }
  return counts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const STATE = "data/watch/state.json";
  if (!fs.existsSync(STATE)) { console.log("status: no watcher state yet"); process.exit(0); }
  const state = JSON.parse(fs.readFileSync(STATE, "utf8"));
  const { makeClient, attest, revoke } = await import("./common.mjs");
  let client = null;
  const c = async () => (client ??= await makeClient());
  const ops = { attest: async (mint, data, exp) => attest(await c(), "status", mint, data, exp),
                revoke: async (a) => revoke(await c(), a) };
  const n = await sync(state, ops, Math.floor(Date.now() / 1000));
  fs.writeFileSync(STATE, JSON.stringify(state, null, 1) + "\n");
  console.log(`status: ${n.issued} issued, ${n.closed} closed, ${n.failed} failed (retried next hour)`);
}
