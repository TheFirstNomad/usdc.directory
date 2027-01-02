// Proof that the caller made an on-chain payment (agent API and MCP).
// A transaction hash is public, so it is never enough to spend the payment: the
// wallet that paid must also sign paymentProofMessage() for that exact transaction.
// No expiry is needed, because a transaction can be spent only once.

import { createPublicClient, http, verifyMessage } from "https://esm.sh/viem@2.21.55";
import { blake2b } from "https://esm.sh/@noble/hashes@1.4.0/blake2b";
import { base58Decode, base64Decode, decodeSignature64, verifyEd25519, verifySolanaMessage } from "./ed25519.ts";
import { EVM_CHAINS } from "./payment-verify.ts";
import { paymentKey } from "./payment-math.ts";

/** The exact text the paying wallet signs. `action` is the method and path, e.g. "POST /agents". */
export function paymentProofMessage(chain: string, txHash: string, action: string): string {
  const k = paymentKey(chain, txHash);
  return `USDC Directory: use my payment\nChain: ${k.chain}\nTransaction: ${k.tx_hash}\nAction: ${action}`;
}

async function verifyEvm(chain: string, payer: string, message: string, signature: string): Promise<boolean> {
  if (!/^0x[0-9a-fA-F]{40}$/.test(payer) || !/^0x([0-9a-fA-F]{2}){65,4000}$/.test(signature)) return false;
  const args = { address: payer as `0x${string}`, message, signature: signature as `0x${string}` };
  if (signature.length === 132) {
    try { if (await verifyMessage(args)) return true; } catch { /* not a plain wallet signature */ }
  }
  // Smart-contract wallets answer for themselves on the chain they paid from (ERC-1271 / ERC-6492).
  for (const rpc of EVM_CHAINS[chain]?.rpcs ?? []) {
    try { return await createPublicClient({ transport: http(rpc) }).verifyMessage(args); } catch { /* try the next RPC */ }
  }
  return false;
}

/** Sui personal message signed with an Ed25519 key: base64(0x00 | signature | public key). */
async function verifySui(payer: string, message: string, signature: string): Promise<boolean> {
  const raw = base64Decode(signature.trim());
  if (!raw || raw.length !== 97 || raw[0] !== 0) return false;
  const pub = raw.slice(65);
  const address = "0x" + Array.from(blake2b(Uint8Array.from([0, ...pub]), { dkLen: 32 }) as Uint8Array, (b) => b.toString(16).padStart(2, "0")).join("");
  if (address !== payer.toLowerCase()) return false;
  const body = new TextEncoder().encode(message);
  const len: number[] = [];
  for (let n = body.length; ; n >>= 7) { if (n < 0x80) { len.push(n); break; } len.push((n & 0x7f) | 0x80); }
  const digest = blake2b(Uint8Array.from([3, 0, 0, ...len, ...body]), { dkLen: 32 }) as Uint8Array;
  return verifyEd25519(pub, raw.slice(1, 65), digest);
}

/** Near: the message signed with one of the paying account's full-access Ed25519 keys. */
async function verifyNear(payer: string, message: string, signature: string): Promise<boolean> {
  const sig = decodeSignature64(signature);
  if (!sig) return false;
  const res = await fetch("https://rpc.mainnet.near.org", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "query", params: { request_type: "view_access_key_list", finality: "final", account_id: payer } }),
  });
  const keys = ((await res.json())?.result?.keys ?? []) as Array<{ public_key?: string; access_key?: { permission?: unknown } }>;
  const data = new TextEncoder().encode(message);
  for (const k of keys.slice(0, 50)) {
    if (k.access_key?.permission !== "FullAccess" || !k.public_key?.startsWith("ed25519:")) continue;
    const pub = base58Decode(k.public_key.slice("ed25519:".length));
    if (pub && await verifyEd25519(pub, sig, data)) return true;
  }
  return false;
}

/** True only when `payer` signed `message`. Any failure counts as "not proven". */
export async function verifyPayerSignature(chain: string, payer: string, message: string, signature: string): Promise<boolean> {
  if (signature.length > 8100) return false;
  try {
    if (chain === "solana") return await verifySolanaMessage(payer, message, signature);
    if (chain === "sui") return await verifySui(payer, message, signature);
    if (chain === "near") return await verifyNear(payer, message, signature);
    return await verifyEvm(chain, payer, message, signature);
  } catch (e) {
    console.warn("payer signature check failed:", (e as Error).message);
    return false;
  }
}
