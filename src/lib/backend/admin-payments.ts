// Moved from the former backend function "admin-payments" (same checks, same responses).
import { adminClient } from "./supabase-admin";
import { verifyAdmin, ADMIN_CORS_HEADERS } from "./admin-auth";
import { computeRevenue, type LedgerRow, type PaidSubmission } from "../adminRevenue";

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

    const paidStatuses = ["confirmed", "finished", "sending"];
    const pendingStatuses = ["awaiting_payment", "confirming"];
    const pending = submissions?.filter((s: any) => pendingStatuses.includes(s.payment_status)) || [];

    // Totals cover all time (the table below shows the last 60 days). Small columns only.
    const { data: allPaid, error: allPaidErr } = await supabase
      .from("submissions")
      .select("created_at, payment_amount")
      .in("payment_status", paidStatuses)
      .limit(20000);
    if (allPaidErr) console.error("Revenue query (submissions) failed:", allPaidErr.message);

    // Agent listings, boosts and paid API calls live only in the payment ledger. If its amount
    // column is not there yet the query fails and those rows are simply not counted.
    const { data: ledger, error: ledgerErr } = await supabase
      .from("used_payments")
      .select("created_at, feature, amount_usdc")
      .not("amount_usdc", "is", null)
      .limit(50000);
    if (ledgerErr) console.warn("Revenue query (ledger) skipped:", ledgerErr.message);

    const revenue = computeRevenue((allPaid ?? []) as PaidSubmission[], (ledger ?? []) as LedgerRow[]);
    const summary = {
      ...revenue,
      pendingCount: pending.length,
      ledgerAvailable: !ledgerErr,
      timezone: "UTC",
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
