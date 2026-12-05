// Shared Solana Attestation Service helpers for Tailproof (devnet).
// The issuer key is read from the path in .env and never printed.
import fs from "node:fs";
import crypto from "node:crypto";
import { createClient, getAddressDecoder } from "@solana/kit";
import { solanaDevnetRpc } from "@solana/kit-plugin-rpc";
import { signerFromFile } from "@solana/kit-plugin-signer";
import {
  SchemaDataType as T, SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS, deriveAttestationPda, deriveEventAuthorityAddress,
  fetchSchema, fetchMaybeAttestation, getCreateAttestationInstruction, getCloseAttestationInstruction,
  serializeAttestationData, deserializeAttestationData,
} from "@solana/attestation";

export const CREDENTIAL_NAME = "Tailproof";
export const SCHEMAS = {
  daily: {
    name: "tailproof-daily-root", version: 1,
    description: "Merkle root of one UTC day of Tailproof launch scores, committed before outcomes are known",
    fields: [["date", T.String], ["root", T.String], ["count", T.U32], ["formula_commit", T.String], ["report_card_hash", T.String]],
  },
  status: {
    name: "tailproof-token-status", version: 1,
    description: "Tailproof watcher status for one token; closing the attestation revokes it",
    fields: [["mint", T.String], ["status", T.String], ["reason", T.String], ["report_hash", T.String]],
  },
};
export const PROGRAM = SOLANA_ATTESTATION_SERVICE_PROGRAM_ADDRESS;
export const ADDRESSES_FILE = "sas/addresses.json";

export function readEnv(path = ".env") {
  const out = {};
  for (const line of fs.readFileSync(path, "utf8").split("\n")) {
    const i = line.indexOf("=");
    if (i > 0 && !line.trim().startsWith("#")) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

export async function makeClient() {
  const keyPath = readEnv().ISSUER_KEYPAIR_PATH;
  if (!keyPath) throw new Error("ISSUER_KEYPAIR_PATH is missing from .env");
  return await createClient().use(signerFromFile(keyPath)).use(solanaDevnetRpc());
}

export const sigOf = (r) => r?.context?.signature ?? r?.signature ?? null;
export const txLink = (s) => (s ? `https://explorer.solana.com/tx/${s}?cluster=devnet` : "(no signature returned)");
export const addrLink = (a) => `https://explorer.solana.com/address/${a}?cluster=devnet`;
export const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");
// A deterministic nonce: anyone can recompute the attestation address for a given label.
export const nonceFor = (label) => getAddressDecoder().decode(crypto.createHash("sha256").update(label).digest());
export const loadAddresses = () => JSON.parse(fs.readFileSync(ADDRESSES_FILE, "utf8"));

export async function buildAttest(client, addr, schemaKey, nonce, data, expirySec) {
  const schemaAddr = addr.schemas[schemaKey];
  const schema = await fetchSchema(client.rpc, schemaAddr);
  const [attestation] = await deriveAttestationPda({ credential: addr.credential, schema: schemaAddr, nonce });
  const ix = getCreateAttestationInstruction({
    payer: client.payer, authority: client.payer, credential: addr.credential, schema: schemaAddr,
    attestation, nonce, data: serializeAttestationData(schema.data, data), expiry: BigInt(expirySec),
  });
  return { ix, attestation };
}

export async function attest(client, schemaKey, nonce, data, expirySec) {
  const { ix, attestation } = await buildAttest(client, loadAddresses(), schemaKey, nonce, data, expirySec);
  return { attestation, signature: sigOf(await client.sendTransaction(ix)) };
}

export async function revoke(client, attestation) {
  const addr = loadAddresses();
  const ix = getCloseAttestationInstruction({
    payer: client.payer, authority: client.payer, credential: addr.credential, attestation,
    eventAuthority: await deriveEventAuthorityAddress(), attestationProgram: PROGRAM,
  });
  return { signature: sigOf(await client.sendTransaction(ix)) };
}

export async function readAttestation(client, attestation) {
  const a = await fetchMaybeAttestation(client.rpc, attestation);
  if (!a.exists) return null;
  const schema = await fetchSchema(client.rpc, a.data.schema);
  return { data: deserializeAttestationData(schema.data, a.data.data), expiry: Number(a.data.expiry), signer: a.data.signer };
}
