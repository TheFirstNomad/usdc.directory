import type { ListingPaymentType } from "@/lib/listingFees";

/** Save a paid listing (or update) by sending the payment tx to the verification function. */
export async function persistListing(
  type: ListingPaymentType,
  txHash: string,
  walletAddress: string,
  submissionData: Record<string, unknown>,
  chain: string,
) {
  const { tier: listingTier, ...listingData } = submissionData as Record<string, unknown> & { tier?: string };
  const res = await fetch("/api/submit-listing", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type,
      tx_hash: txHash,
      chain,
      wallet_address: walletAddress,
      tier: listingTier ?? "standard",
      data: listingData,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new SaveError(err.error || "Failed to save listing", res.status);
  }
  return res.json();
}

/** The server refused to save. `status` 400 means the details are wrong: retrying unchanged data cannot work. */
export class SaveError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "SaveError";
    this.status = status;
  }
  /** The listing details were rejected (fix the form, then save with the same payment). */
  get isValidation(): boolean {
    return this.status === 400;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Saves a fresh payment. The chain may not show the transaction to the server yet (402/503), so
 * those answers are retried a few times before the caller shows its retry screen.
 */
export async function persistWithConfirmationRetry(
  type: ListingPaymentType,
  txHash: string,
  walletAddress: string,
  submissionData: Record<string, unknown>,
  chain: string,
  { attempts = 6, delayMs = 5000, onWait }: { attempts?: number; delayMs?: number; onWait?: (attempt: number) => void } = {},
) {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await persistListing(type, txHash, walletAddress, submissionData, chain);
    } catch (e) {
      last = e;
      const retryable = e instanceof SaveError && (e.status === 402 || e.status === 503) && /not found|RPC|not successful|unavailable|pending|confirm/i.test(e.message);
      if (!retryable || i === attempts) break;
      onWait?.(i);
      await sleep(delayMs);
    }
  }
  throw last;
}

/**
 * A payment that was confirmed on-chain but whose listing could not be saved yet.
 * Kept in sessionStorage (tx hashes are public) so a refresh does not lose it.
 */
export interface PendingPayment {
  type: ListingPaymentType;
  txHash: string;
  chain: string;
  wallet: string;
  submissionData: Record<string, unknown>;
  savedAt: number;
}

const PENDING_KEY = "usdcdir:pending-payment";

export function savePendingPayment(p: Omit<PendingPayment, "savedAt">): void {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify({ ...p, savedAt: Date.now() }));
  } catch {
    /* storage unavailable (private mode): fall back to in-memory retry only */
  }
}

export function loadPendingPayment(): PendingPayment | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingPayment;
    if (!p?.txHash || !p?.chain || !p?.wallet || !p?.type) return null;
    return p;
  } catch {
    return null;
  }
}

export function clearPendingPayment(): void {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* ignore */
  }
}
