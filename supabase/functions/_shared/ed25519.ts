// Ed25519 signature checks for Solana, Sui and Near payers. No imports on purpose:
// loaded by Deno (agent API, MCP), by the app's server endpoints and by vitest.

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58Decode(s: string): Uint8Array<ArrayBuffer> | null {
  if (!s || s.length > 128) return null;
  const out: number[] = []; // little-endian base 256
  for (const ch of s) {
    let carry = B58.indexOf(ch);
    if (carry < 0) return null;
    for (let i = 0; i < out.length; i++) {
      carry += out[i]! * 58;
      out[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) { out.push(carry & 0xff); carry >>= 8; }
  }
  for (const ch of s) { if (ch !== "1") break; out.push(0); }
  return Uint8Array.from(out.reverse());
}

export function base64Decode(s: string): Uint8Array<ArrayBuffer> | null {
  try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; }
}

/** Reads a 64-byte signature written as hex, base64 or base58 (an "ed25519:" prefix is allowed). */
export function decodeSignature64(raw: string): Uint8Array<ArrayBuffer> | null {
  const s = raw.trim().replace(/^ed25519:/, "");
  const hex = s.replace(/^0x/, "");
  let bytes: Uint8Array<ArrayBuffer> | null;
  if (/^[0-9a-fA-F]{128}$/.test(hex)) bytes = Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
  else if (s.endsWith("==")) bytes = base64Decode(s); // 64 bytes in base64 always end with ==
  else bytes = base58Decode(s);
  return bytes?.length === 64 ? bytes : null;
}

export async function verifyEd25519(publicKey: Uint8Array, signature: Uint8Array, data: Uint8Array): Promise<boolean> {
  if (publicKey.length !== 32 || signature.length !== 64) return false;
  try {
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(publicKey), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, key, Uint8Array.from(signature), Uint8Array.from(data));
  } catch {
    return false;
  }
}

/** Checks a text message signed by a Solana wallet. */
export async function verifySolanaMessage(address: string, message: string, signature: string): Promise<boolean> {
  const key = base58Decode(address);
  const sig = decodeSignature64(signature);
  return !!key && !!sig && await verifyEd25519(key, sig, new TextEncoder().encode(message));
}
