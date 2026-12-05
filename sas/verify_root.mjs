// Anyone can run this: no key needed. Reads one day's root attestation from Solana devnet and checks it
// against the committed root file (which `python forward.py verify DATE` checks against the scores).
// Usage: node sas/verify_root.mjs 2026-12-06
import fs from "node:fs";
import { createClient } from "@solana/kit";
import { solanaDevnetRpc } from "@solana/kit-plugin-rpc";
import { deriveAttestationPda } from "@solana/attestation";
import { readAttestation, nonceFor, loadAddresses, addrLink } from "./common.mjs";

const date = process.argv[2];
if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) { console.error("usage: node sas/verify_root.mjs YYYY-MM-DD"); process.exit(2); }
const file = JSON.parse(fs.readFileSync(`data/forward/roots/${date}.json`, "utf8"));
const addr = loadAddresses();
const client = createClient().use(solanaDevnetRpc());
const [pda] = await deriveAttestationPda({ credential: addr.credential, schema: addr.schemas.daily, nonce: nonceFor(`setae-daily:${date}`) });
const onchain = await readAttestation(client, pda);
if (!onchain) { console.log(`${date}: no attestation on chain at ${pda}`); process.exit(1); }
const ok = onchain.data.root === file.root && Number(onchain.data.count) === file.count && onchain.signer === addr.issuer;
console.log(`${date}: on chain  ${onchain.data.root} (${onchain.data.count} scores, signed by ${onchain.signer})`);
console.log(`${"".padEnd(12)}committed ${file.root} (${file.count} scores)`);
console.log(`${"".padEnd(12)}${ok ? "MATCH" : "MISMATCH"} | ${addrLink(pda)}`);
process.exit(ok ? 0 : 1);
