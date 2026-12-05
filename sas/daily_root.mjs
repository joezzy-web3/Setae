// Attests one UTC day's Merkle root of Setae scores on Solana (devnet).
// Usage: node sas/daily_root.mjs 2026-12-06   (needs data/forward/roots/<date>.json from forward.py root)
import fs from "node:fs";
import { makeClient, attest, nonceFor, txLink, addrLink, buildAttest, readAttestation, loadAddresses } from "./common.mjs";

const date = process.argv[2];
const file = `data/forward/roots/${date}.json`;
const r = JSON.parse(fs.readFileSync(file, "utf8"));
if (r.attestation) { console.log(`${date} already attested: ${r.attestation}`); process.exit(0); }
const client = await makeClient();
const nonce = nonceFor(`setae-daily:${date}`);
const data = { date, root: r.root, count: r.count, formula_commit: r.formula_commit, report_card_hash: r.report_card_hash };
const expiry = Math.floor(Date.now() / 1000) + 365 * 86400;
// An earlier run may have landed on chain and then failed before saving the file: look before creating.
const { attestation: pda } = await buildAttest(client, loadAddresses(), "daily", nonce, data, expiry);
const cur = await readAttestation(client, pda);
let res;
if (cur) {
  if (cur.data.root !== r.root || String(cur.data.count) !== String(r.count)) {
    console.error(`CONFLICT: ${date} is already attested on chain with a different root (${cur.data.root}); not overwriting`);
    process.exit(2);
  }
  console.log(`${date} was already on chain with this root; recording it`);
  res = { attestation: pda, signature: null };
} else res = await attest(client, "daily", nonce, data, expiry);
Object.assign(r, { attestation: res.attestation, attest_tx: res.signature, attested_at: new Date().toISOString() });
fs.writeFileSync(file, JSON.stringify(r, null, 1) + "\n");
console.log(`root ${date} attested: ${addrLink(res.attestation)}\n  ${txLink(res.signature)}`);
