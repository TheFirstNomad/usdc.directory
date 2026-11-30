import type { ListingPaymentType } from "@/lib/listingFees";

/** Save a paid listing (or update) by sending the payment tx to the verification function. */
export async function persistListing(
  type: ListingPaymentType,
  txHash: string,
  walletAddress: string,
  submissionData: Record<string, unknown>,
  chain: string,
) {
  const supabaseUrl =
    import.meta.env.VITE_SUPABASE_URL || "https://ddhytszijvfejnymrwgd.supabase.co";
  const { tier: listingTier, ...listingData } = submissionData as Record<string, unknown> & { tier?: string };
  const res = await fetch(`${supabaseUrl}/functions/v1/submit-listing`, {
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
    throw new Error(err.error || "Failed to save listing");
  }
  return res.json();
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
