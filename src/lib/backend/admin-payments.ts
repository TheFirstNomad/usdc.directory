// Moved from the former backend function "admin-payments" (same checks, same responses).
import { adminClient } from "./supabase-admin";
import { verifyAdmin, ADMIN_CORS_HEADERS } from "./admin-auth";

const corsHeaders: Record<string, string> = {};

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = adminClient();

    if (!(await verifyAdmin(req, supabase))) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }



    // DELETE handler
    if (req.method === "DELETE") {
      const { id } = await req.json();
      if (!id || typeof id !== "string") {
        return new Response(JSON.stringify({ error: "Missing submission id" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: sub } = await supabase
        .from("submissions")
        .select("partner_id")
        .eq("id", id)
        .single();

      if (sub?.partner_id) {
        await supabase.from("partners").delete().eq("id", sub.partner_id);
      }

      const { error: delError } = await supabase
        .from("submissions")
        .delete()
        .eq("id", id);

      if (delError) {
        console.error("Delete error:", delError);
        return new Response(JSON.stringify({ error: "Failed to delete submission" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // GET handler
    const sixtyDaysAgo = new Date();
    sixtyDaysAgo.setDate(sixtyDaysAgo.getDate() - 60);

    const { data: submissions, error } = await supabase
      .from("submissions")
      .select("*")
      .gte("created_at", sixtyDaysAgo.toISOString())
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Query error:", error);
      return new Response(JSON.stringify({ error: "Failed to fetch data" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

    const paidStatuses = ["confirmed", "finished", "sending"];
    const pendingStatuses = ["awaiting_payment", "confirming"];

    const paid = submissions?.filter((s: any) => paidStatuses.includes(s.payment_status)) || [];
    const pending = submissions?.filter((s: any) => pendingStatuses.includes(s.payment_status)) || [];

    // Use actual payment_amount if stored; fall back to 3 USDC (current standard fee)
    const toUsdc = (s: any) => Number(s.payment_amount ?? 3);

    const summary = {
      revenueToday: paid
        .filter((s: any) => s.created_at >= todayStart)
        .reduce((acc: number, s: any) => acc + toUsdc(s), 0),
      revenueMonth: paid
        .filter((s: any) => s.created_at >= monthStart)
        .reduce((acc: number, s: any) => acc + toUsdc(s), 0),
      totalRevenue: paid.reduce((acc: number, s: any) => acc + toUsdc(s), 0),
      totalPaid: paid.length,
      pendingCount: pending.length,
    };

    return new Response(
      JSON.stringify({ submissions: submissions || [], summary }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Unexpected error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}
