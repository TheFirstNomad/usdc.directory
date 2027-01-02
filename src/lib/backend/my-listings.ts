/**
 * my-listings: the listings owned by a wallet, for the wallet that proves it with a signature.
 *
 * POST { address, message, signature }   (message built by src/lib/ownerSession.ts)
 * -> { listings: [{ id, name, description, logo_url, logo_emoji, categories, boosted_until, featured }] }
 *
 * Only ordinary wallets (EVM accounts that sign with a private key) can sign in this way.
 */
import { adminClient } from "./supabase-admin";
import { verifyOwnerProof } from "./owner-proof";

const PUBLISHED_STATUSES = ["confirmed", "finished", "sending"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return json({ error: "Request body must be valid JSON" }, 400); }

  const proof = await verifyOwnerProof({ address: body?.["address"], message: body?.["message"], signature: body?.["signature"] });
  if (!proof.ok) return json({ error: proof.error }, proof.status);

  try {
    const supabase = adminClient();
    const { data, error } = await supabase
      .from("partners")
      .select("id, name, description, logo_url, logo_emoji, categories, boosted_until, featured, created_at")
      .eq("wallet_address", proof.address)
      .in("payment_status", PUBLISHED_STATUSES)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) {
      console.error("my-listings query failed:", error.message);
      return json({ error: "Could not load listings, please retry shortly" }, 503);
    }
    return json({ listings: data ?? [] });
  } catch (e) {
    console.error("my-listings error:", e);
    return json({ error: "Internal server error" }, 500);
  }
}
