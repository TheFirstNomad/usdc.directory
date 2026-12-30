CREATE TABLE public.admin_sessions (
  id uuid PRIMARY KEY,
  admin_address text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX admin_sessions_admin_address_idx ON public.admin_sessions (admin_address);

REVOKE ALL ON public.admin_sessions FROM anon, authenticated;
GRANT ALL ON public.admin_sessions TO service_role;

ALTER TABLE public.admin_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "No client reads admin_sessions" ON public.admin_sessions FOR SELECT TO anon, authenticated USING (false);
CREATE POLICY "No client inserts admin_sessions" ON public.admin_sessions FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY "No client updates admin_sessions" ON public.admin_sessions FOR UPDATE TO anon, authenticated USING (false);
CREATE POLICY "No client deletes admin_sessions" ON public.admin_sessions FOR DELETE TO anon, authenticated USING (false);