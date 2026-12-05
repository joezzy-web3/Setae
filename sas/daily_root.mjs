// Attests one UTC day's Merkle root of Tailproof scores on Solana (devnet).
// Usage: node sas/daily_root.mjs 2026-12-06   (needs data/forward/roots/<date>.json from forward.py root)
import fs from "node:fs";
import { makeClient, attest, nonceFor, txLink, addrLink } from "./common.mjs";

const date = process.argv[2];
const file = `data/forward/roots/${date}.json`;
const r = JSON.parse(fs.readFileSync(file, "utf8"));
if (r.attestation) { console.log(`${date} already attested: ${r.attestation}`); process.exit(0); }
const client = await makeClient();
const res = await attest(client, "daily", nonceFor(`tailproof-daily:${date}`),
  { date, root: r.root, count: r.count, formula_commit: r.formula_commit, report_card_hash: r.report_card_hash },
  Math.floor(Date.now() / 1000) + 365 * 86400);
Object.assign(r, { attestation: res.attestation, attest_tx: res.signature, attested_at: new Date().toISOString() });
fs.writeFileSync(file, JSON.stringify(r, null, 1) + "\n");
console.log(`root ${date} attested: ${addrLink(res.attestation)}\n  ${txLink(res.signature)}`);
