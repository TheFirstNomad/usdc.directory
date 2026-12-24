// Server-only database client with full access. Never import this from page code:
// it is only used inside the /api server endpoints.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AdminClient = SupabaseClient<any, "public", any>;

export function adminClient(): AdminClient {
  const url = process.env["SUPABASE_URL"] ?? import.meta.env.VITE_SUPABASE_URL;
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) throw new Error("Backend credentials are not configured on the server");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
