// Moved from the former backend function "admin-session" (same checks, same responses).
import { adminClient } from "./supabase-admin";
// POST exchanges one fresh owner-wallet signature for a short-lived admin session token.
// DELETE signs the owner out: every admin pass stops working immediately.
import { OWNER_WALLET, verifyAdminSignature } from "./admin-auth";
import { issueAdminSession, revokeAdminSessions, verifyAdminSession } from "../../../supabase/functions/_shared/admin-session";

const corsHeaders: Record<string, string> = {};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST" && req.method !== "DELETE") return json({ error: "Method not allowed" }, 405);

  try {
    const secret = process.env["ADMIN_SESSION_SECRET"];
    if (!secret) return json({ error: "Admin sessions not configured" }, 500);

    const supabase = adminClient();
    if (req.method === "DELETE") {
      const pass = req.headers.get("x-admin-session") ?? "";
      if (!(await verifyAdminSession(supabase, secret, pass, OWNER_WALLET))) {
        return json({ error: "Unauthorized" }, 403);
      }
      await revokeAdminSessions(supabase, OWNER_WALLET);
      return json({ success: true });
    }
    if (!(await verifyAdminSignature(req, supabase))) {
      return json({ error: "Unauthorized" }, 403);
    }
    const { token, expiresAt } = await issueAdminSession(supabase, secret, OWNER_WALLET);
    return json({ token, expiresAt });
  } catch (err) {
    console.error("admin-session error:", err);
    return json({ error: "Internal server error" }, 500);
  }
}
