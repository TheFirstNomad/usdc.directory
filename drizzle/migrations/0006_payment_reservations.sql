CREATE TABLE public.payment_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  secret_hash text NOT NULL,
  chain text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('listing', 'featured', 'update', 'agent')),
  amount_units bigint NOT NULL CHECK (amount_units > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  CONSTRAINT payment_reservations_chain_amount_key UNIQUE (chain, amount_units)
);
CREATE INDEX payment_reservations_expires_at_idx ON public.payment_reservations (expires_at);
REVOKE ALL ON public.payment_reservations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_reservations TO service_role;
ALTER TABLE public.payment_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No client access to payment reservations" ON public.payment_reservations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMENT ON TABLE public.payment_reservations IS 'One unique exact amount per manual payment; only the holder of the secret can use the matching transaction.';