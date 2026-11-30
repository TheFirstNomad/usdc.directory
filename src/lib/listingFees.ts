/** Listing fees in USDC. Must match the amounts enforced in supabase/functions/submit-listing. */
export type ListingTier = "standard" | "featured";
export type ListingPaymentType = "listing" | "update";

export const FEE_STANDARD_USDC = 3;
export const FEE_FEATURED_USDC = 28;
export const FEE_UPDATE_USDC = 1;

export function getListingFeeUsdc(type: ListingPaymentType, tier?: unknown): number {
  if (type === "update") return FEE_UPDATE_USDC;
  return tier === "featured" ? FEE_FEATURED_USDC : FEE_STANDARD_USDC;
}
