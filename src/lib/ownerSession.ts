/**
 * Proof that a visitor controls a wallet, used by "My Listings" and the edit page.
 *
 * The wallet signs a short plain-text message (no funds, no approvals). The server checks the
 * signature and only then returns the listings owned by that wallet. Replaces the two database
 * functions that were closed to the public (they listed any wallet's listings to anyone).
 */

export const OWNER_SESSION_MAX_AGE_MS = 60 * 60 * 1000; // a signed message is good for one hour
const CLOCK_SKEW_MS = 5 * 60 * 1000;

export const EVM_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

export function buildOwnerMessage(address: string, issuedAt: string): string {
  return [
    "USDC Directory: show my listings",
    "This only proves you control this wallet. It does not send funds or approve anything.",
    `Wallet: ${address.toLowerCase()}`,
    `Issued: ${issuedAt}`,
  ].join("\n");
}

/** Pulls the wallet and issue time out of a message we built. Returns null for anything else. */
export function parseOwnerMessage(message: string): { address: string; issuedAt: string } | null {
  const m = /^USDC Directory: show my listings\nThis only proves you control this wallet\. It does not send funds or approve anything\.\nWallet: (0x[0-9a-f]{40})\nIssued: (\d{4}-\d{2}-\d{2}T[\d:.]+Z)$/.exec(message);
  return m ? { address: m[1]!, issuedAt: m[2]! } : null;
}

/** Whether a message issued at `issuedAt` may still be used at `now`. */
export function isFreshOwnerMessage(issuedAt: string, now = Date.now()): boolean {
  const t = Date.parse(issuedAt);
  if (!Number.isFinite(t)) return false;
  return t <= now + CLOCK_SKEW_MS && now - t <= OWNER_SESSION_MAX_AGE_MS;
}
