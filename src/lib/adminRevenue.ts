/**
 * Revenue for the admin payment monitor.
 *
 * Business listings and updates are in `submissions`. Agent listings, boosts and paid API calls are
 * recorded only in `used_payments` (amount filled in when the payment is consumed). Both sources are
 * added up here without counting a payment twice. Days and months are cut at UTC midnight.
 */

export interface PaidSubmission {
  created_at: string;
  payment_amount: number | string | null;
}

export interface LedgerRow {
  created_at: string;
  feature: string;
  amount_usdc: number | string | null;
}

export interface RevenueBreakdown {
  listings: number;
  agents: number;
  boosts: number;
  api: number;
}

export interface RevenueSummary {
  revenueToday: number;
  revenueMonth: number;
  totalRevenue: number;
  totalPaid: number;
  breakdown: RevenueBreakdown;
}

/** Fee used for older listings that were saved before the amount was stored. */
export const DEFAULT_LISTING_FEE = 3;

type Bucket = keyof RevenueBreakdown;

/** Which bucket a ledger row belongs to, or null when `submissions` already counts it (or it is old history). */
export function ledgerBucket(feature: string): Bucket | null {
  if (feature === "submit-ai-agent") return "agents";
  if (feature === "boost-listing") return "boosts";
  if (feature.startsWith("api:")) return "api";
  return null; // submit-listing:* is in submissions; legacy-* rows have no amount
}

const num = (v: number | string | null | undefined, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== undefined && v !== "" ? n : fallback;
};

export function computeRevenue(paidSubmissions: PaidSubmission[], ledger: LedgerRow[], now = new Date()): RevenueSummary {
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);

  const out: RevenueSummary = {
    revenueToday: 0, revenueMonth: 0, totalRevenue: 0, totalPaid: paidSubmissions.length,
    breakdown: { listings: 0, agents: 0, boosts: 0, api: 0 },
  };
  const add = (bucket: Bucket, amount: number, createdAt: string) => {
    const t = Date.parse(createdAt);
    out.totalRevenue += amount;
    out.breakdown[bucket] += amount;
    if (t >= monthStart) out.revenueMonth += amount;
    if (t >= todayStart) out.revenueToday += amount;
  };

  for (const s of paidSubmissions) add("listings", num(s.payment_amount, DEFAULT_LISTING_FEE), s.created_at);
  for (const l of ledger) {
    const bucket = ledgerBucket(l.feature);
    const amount = num(l.amount_usdc, NaN);
    if (!bucket || !Number.isFinite(amount)) continue;
    add(bucket, amount, l.created_at);
  }
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  out.revenueToday = round(out.revenueToday);
  out.revenueMonth = round(out.revenueMonth);
  out.totalRevenue = round(out.totalRevenue);
  for (const k of Object.keys(out.breakdown) as Bucket[]) out.breakdown[k] = round(out.breakdown[k]);
  return out;
}
