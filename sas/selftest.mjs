// Proves the full status cycle on devnet: issue -> read back -> revoke -> confirm gone.
import fs from "node:fs";
import { makeClient, attest, revoke, readAttestation, sha256, txLink, addrLink } from "./common.mjs";

const MINT = process.argv[2] || "So11111111111111111111111111111111111111112";
const client = await makeClient();
const data = { mint: MINT, status: "watch", reason: "selftest", report_hash: sha256(`selftest:${MINT}`) };

const issued = await attest(client, "status", MINT, data, Math.floor(Date.now() / 1000) + 3600);
console.log("1. issued status attestation:", issued.attestation, "\n  ", txLink(issued.signature));
const read = await readAttestation(client, issued.attestation);
console.log("2. read back from chain:", JSON.stringify(read?.data));
const rev = await revoke(client, issued.attestation);
console.log("3. revoked (attestation closed):", txLink(rev.signature));
const gone = await readAttestation(client, issued.attestation);
console.log("4. after revoke:", gone === null ? "gone, as expected" : "STILL PRESENT - check this");

fs.writeFileSync("sas/selftest.json", JSON.stringify({ mint: MINT, attestation: issued.attestation,
  issue_tx: issued.signature, revoke_tx: rev.signature, read_back: read?.data, revoked: gone === null,
  at: new Date().toISOString() }, null, 1) + "\n");
console.log("saved sas/selftest.json |", addrLink(issued.attestation));
