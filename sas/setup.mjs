// One-time setup on devnet: the Tailproof credential and its two schemas.
// Safe to run again: anything that already exists is skipped.
import fs from "node:fs";
import {
  deriveCredentialPda, deriveSchemaPda, fetchMaybeCredential, fetchMaybeSchema,
  getCreateCredentialInstruction, getCreateSchemaInstruction,
} from "@solana/attestation";
import { makeClient, CREDENTIAL_NAME, SCHEMAS, PROGRAM, ADDRESSES_FILE, sigOf, txLink, addrLink } from "./common.mjs";

const client = await makeClient();
const issuer = client.payer.address;
console.log("issuer (public):", issuer);

const [credential] = await deriveCredentialPda({ authority: issuer, name: CREDENTIAL_NAME });
if ((await fetchMaybeCredential(client.rpc, credential)).exists) {
  console.log("credential already exists:", credential);
} else {
  const r = await client.sendTransaction(getCreateCredentialInstruction({
    payer: client.payer, credential, authority: client.payer, name: CREDENTIAL_NAME, signers: [issuer],
  }));
  console.log("credential created:", credential, "\n  ", txLink(sigOf(r)));
}

const schemas = {};
for (const [key, s] of Object.entries(SCHEMAS)) {
  const [schema] = await deriveSchemaPda({ credential, name: s.name, version: s.version });
  schemas[key] = schema;
  if ((await fetchMaybeSchema(client.rpc, schema)).exists) { console.log(`schema ${s.name} already exists:`, schema); continue; }
  const r = await client.sendTransaction(getCreateSchemaInstruction({
    payer: client.payer, authority: client.payer, credential, schema, name: s.name, description: s.description,
    layout: s.fields.map((f) => f[1]), fieldNames: s.fields.map((f) => f[0]),
  }));
  console.log(`schema ${s.name} created:`, schema, "\n  ", txLink(sigOf(r)));
}

fs.writeFileSync(ADDRESSES_FILE, JSON.stringify({ cluster: "devnet", program: PROGRAM, issuer, credential, schemas }, null, 1) + "\n");
console.log(`\nsaved public addresses to ${ADDRESSES_FILE}\ncredential: ${addrLink(credential)}`);
