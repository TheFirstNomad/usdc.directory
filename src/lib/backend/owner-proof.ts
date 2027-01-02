import { verifyMessage } from "viem";
import { parseOwnerMessage, isFreshOwnerMessage, EVM_ADDRESS_RE } from "../ownerSession";

type OwnerProof = { ok: true; address: string } | { ok: false; status: number; error: string };

/**
 * Checks that the caller controls `address`: a fresh message built by src/lib/ownerSession.ts,
 * signed by that wallet. Returns the proven wallet in lowercase.
 *
 * Only ordinary wallets (EVM accounts that sign with a private key) can prove themselves this way.
 */
export async function verifyOwnerProof(input: { address: unknown; message: unknown; signature: unknown }): Promise<OwnerProof> {
  const address = String(input.address ?? "");
  const message = String(input.message ?? "");
  const signature = String(input.signature ?? "");
  if (!EVM_ADDRESS_RE.test(address) || message.length > 400 || !/^0x[0-9a-fA-F]{130,}$/.test(signature) || signature.length > 1000) {
    return { ok: false, status: 400, error: "Invalid request" };
  }

  const parsed = parseOwnerMessage(message);
  if (!parsed || parsed.address !== address.toLowerCase()) return { ok: false, status: 400, error: "Invalid sign-in message" };
  if (!isFreshOwnerMessage(parsed.issuedAt)) return { ok: false, status: 401, error: "Sign-in expired. Please sign again." };

  let valid = false;
  try {
    valid = await verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` });
  } catch { valid = false; }
  if (!valid) return { ok: false, status: 401, error: "Signature does not match this wallet. Smart-contract wallets are not supported here yet." };
  return { ok: true, address: parsed.address };
}
