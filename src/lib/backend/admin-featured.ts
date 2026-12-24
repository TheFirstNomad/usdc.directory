// Moved from the former backend function "admin-featured" (same checks, same responses).
import { adminClient } from "./supabase-admin";
import { verifyAdmin, ADMIN_CORS_HEADERS } from "./admin-auth";

const corsHeaders: Record<string, string> = {};

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = adminClient();

  if (!(await verifyAdmin(req, supabase))) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 403,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    if (req.method === "GET") {
      const { data, error } = await supabase
        .from("partners")
        .select("id, name, logo_url, logo_emoji, website, categories, region, featured, created_at")
        .order("name", { ascending: true });

      if (error) throw error;

      const featuredCount = (data || []).filter((p: any) => p.featured).length;
      return new Response(
        JSON.stringify({ partners: data || [], featuredCount }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (req.method === "POST") {
      const { partnerId, featured } = await req.json();

      if (!partnerId || typeof featured !== "boolean") {
        return new Response(
          JSON.stringify({ error: "partnerId and featured (boolean) required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (featured) {
        const { count } = await supabase
          .from("partners")
          .select("id", { count: "exact", head: true })
          .eq("featured", true);

        if ((count ?? 0) >= 8) {
          return new Response(
            JSON.stringify({ error: "Maximum 8 featured listings allowed. Unfeature one first." }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }

      const { error } = await supabase
        .from("partners")
        .update({ featured, updated_at: new Date().toISOString() })
        .eq("id", partnerId);

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
}
