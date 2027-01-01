-- Amount and payer for each consumed payment, so the admin revenue view can count every paid
-- feature (listings, agent listings, boosts, paid API calls) from one place.
-- Additive and idempotent. The app writes these columns best-effort after claiming a payment,
-- so the claim itself never depends on this migration.
ALTER TABLE public.used_payments
  ADD COLUMN IF NOT EXISTS amount_usdc numeric(12,6),
  ADD COLUMN IF NOT EXISTS payer text;
