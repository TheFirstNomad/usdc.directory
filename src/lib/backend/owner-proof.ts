import { createPublicClient, http, verifyMessage } from "viem";
import { verifySolanaMessage } from "../../../supabase/functions/_shared/ed25519";
import { parseOwnerMessage, isFreshOwnerMessage, EVM_ADDRESS_RE, SOLANA_ADDRESS_RE } from "../ownerSession";
import { EVM_CHAINS } from "./payment-verify";

type OwnerProof = { ok: true; address: string } | { ok: false; status: number; error: string };

/**
 * Checks that the caller controls `address`: a fresh message built by src/lib/ownerSession.ts,
 * signed by that wallet. Returns the proven wallet (EVM in lowercase, Solana as written).
 *
 * Without `chain` only ordinary EVM wallets can prove themselves. With the payment's `chain`,
 * Solana wallets and smart-contract wallets on that chain (ERC-1271 / ERC-6492) can too.
 */
export async function verifyOwnerProof(input: { address: unknown; message: unknown; signature: unknown; chain?: string }): Promise<OwnerProof> {
  const address = String(input.address ?? "").trim();
  const message = String(input.message ?? "");
  const signature = String(input.signature ?? "");
  const solana = input.chain === "solana";
  const addressOk = (solana ? SOLANA_ADDRESS_RE : EVM_ADDRESS_RE).test(address);
  const signatureOk = solana
    ? signature.length >= 64 && signature.length <= 140
    : /^0x[0-9a-fA-F]{130,}$/.test(signature) && signature.length <= (input.chain ? 8000 : 1000);
  if (!addressOk || message.length > 400 || !signatureOk) return { ok: false, status: 400, error: "Invalid request" };

  const parsed = parseOwnerMessage(message);
  if (!parsed || parsed.address !== (solana ? address : address.toLowerCase())) return { ok: false, status: 400, error: "Invalid sign-in message" };
  if (!isFreshOwnerMessage(parsed.issuedAt)) return { ok: false, status: 401, error: "Sign-in expired. Please sign again." };

  const valid = solana ? await verifySolanaMessage(address, message, signature) : await verifyEvmMessage(address, message, signature, input.chain);
  if (!valid) {
    return { ok: false, status: 401, error: input.chain ? "Signature does not match this wallet." : "Signature does not match this wallet. Smart-contract wallets are not supported here yet." };
  }
  return { ok: true, address: parsed.address };
}

async function verifyEvmMessage(address: string, message: string, signature: string, chain?: string): Promise<boolean> {
  const args = { address: address as `0x${string}`, message, signature: signature as `0x${string}` };
  try { if (await verifyMessage(args)) return true; } catch { /* not a plain wallet signature */ }
  for (const rpc of (chain && EVM_CHAINS[chain]?.rpcs) || []) {
    try { return await createPublicClient({ transport: http(rpc) }).verifyMessage(args); } catch { /* try the next RPC */ }
  }
  return false;
}
