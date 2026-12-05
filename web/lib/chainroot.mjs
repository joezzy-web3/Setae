// Reads a day's root attestation straight from Solana devnet, from the visitor's own browser.
import { createSolanaRpc, getAddressDecoder } from "@solana/kit";
import { deriveAttestationPda, fetchMaybeAttestation, fetchSchema, deserializeAttestationData } from "@solana/attestation";

export const DEVNET_RPC = "https://api.devnet.solana.com";
export async function nonceFor(label) {
  return getAddressDecoder().decode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(label))));
}
export async function readAttestationAt(credential, schema, nonce, rpcUrl = DEVNET_RPC) {
  const [pda] = await deriveAttestationPda({ credential, schema, nonce });
  const rpc = createSolanaRpc(rpcUrl);
  const a = await fetchMaybeAttestation(rpc, pda);
  if (!a.exists) return { pda, exists: false };
  const s = await fetchSchema(rpc, a.data.schema);
  return { pda, exists: true, data: deserializeAttestationData(s.data, a.data.data), signer: a.data.signer, expiry: Number(a.data.expiry) };
}
export async function readDailyRoot(date, addr) {
  return readAttestationAt(addr.credential, addr.schemas.daily, await nonceFor(`setae-daily:${date}`));
}
