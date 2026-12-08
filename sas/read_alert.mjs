// Anyone can run this: no key needed. Reads a token's Setae alert straight from Solana devnet, using only its mint
// (the alert's nonce is the mint), and checks it against the watcher's committed record.
// An alert is closed when it expires; its issuing transaction stays on chain, so that link is printed too.
// Usage: node sas/read_alert.mjs <mint>
import fs from "node:fs";
import { createClient } from "@solana/kit";
import { solanaDevnetRpc } from "@solana/kit-plugin-rpc";
import { deriveAttestationPda } from "@solana/attestation";
import { readAttestation, loadAddresses, addrLink, txLink } from "./common.mjs";

const mint = process.argv[2];
if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint || "")) { console.error("usage: node sas/read_alert.mjs <mint>"); process.exit(2); }
const addr = loadAddresses();
const [pda] = await deriveAttestationPda({ credential: addr.credential, schema: addr.schemas.status, nonce: mint });
const state = JSON.parse(fs.readFileSync("data/watch/state.json", "utf8"))[mint];
const onchain = await readAttestation(createClient().use(solanaDevnetRpc()), pda);

if (onchain) {
  const ok = onchain.signer === addr.issuer && onchain.data.mint === mint && (!state?.desired || onchain.data.report_hash === state.desired.report_hash);
  console.log(`alert live on Solana: ${onchain.data.status} · ${onchain.data.reason} · until ${new Date(onchain.expiry * 1000).toISOString().slice(0, 16)} UTC`);
  console.log(`signed by ${onchain.signer} (Setae's issuer: ${onchain.signer === addr.issuer ? "yes" : "NO"})`);
  console.log(`report hash ${onchain.data.report_hash} ${state?.desired ? `(watcher record: ${ok ? "MATCH" : "MISMATCH"})` : ""}`);
  console.log(addrLink(pda));
} else {
  console.log(`no live alert for ${mint} at ${pda}`);
}
for (const x of state?.chain_log || []) console.log(`${x.action} ${new Date(x.at * 1000).toISOString().slice(0, 16)} UTC · ${x.reason || ""} · ${txLink(x.tx)}`);
