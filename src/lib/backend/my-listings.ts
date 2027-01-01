/**
 * my-listings: the listings owned by a wallet, for the wallet that proves it with a signature.
 *
 * POST { address, message, signature }   (message built by src/lib/ownerSession.ts)
 * -> { listings: [{ id, name, description, logo_url, logo_emoji, categories, boosted_until, featured }] }
 *
 * Only ordinary wallets (EVM accounts that sign with a private key) can sign in this way.
 */
import { verifyMessage } from "viem";
import { adminClient } from "./supabase-admin";
import { parseOwnerMessage, isFreshOwnerMessage, EVM_ADDRESS_RE } from "../ownerSession";

const PUBLISHED_STATUSES = ["confirmed", "finished", "sending"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function handle(req: Request): Promise<Response> {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body: Record<string, unknown>;
  try { body = (await req.json()) as Record<string, unknown>; } catch { return json({ error: "Request body must be valid JSON" }, 400); }

  const address = String(body["address"] ?? "");
  const message = String(body["message"] ?? "");
  const signature = String(body["signature"] ?? "");
  if (!EVM_ADDRESS_RE.test(address) || message.length > 400 || !/^0x[0-9a-fA-F]{130,}$/.test(signature) || signature.length > 1000) {
    return json({ error: "Invalid request" }, 400);
  }

  const parsed = parseOwnerMessage(message);
  if (!parsed || parsed.address !== address.toLowerCase()) return json({ error: "Invalid sign-in message" }, 400);
  if (!isFreshOwnerMessage(parsed.issuedAt)) return json({ error: "Sign-in expired. Please sign again." }, 401);

  let valid = false;
  try {
    valid = await verifyMessage({ address: address as `0x${string}`, message, signature: signature as `0x${string}` });
  } catch { valid = false; }
  if (!valid) return json({ error: "Signature does not match this wallet. Smart-contract wallets are not supported here yet." }, 401);

  try {
    const supabase = adminClient();
    const { data, error } = await supabase
      .from("partners")
      .select("id, name, description, logo_url, logo_emoji, categories, boosted_until, featured, created_at")
      .eq("wallet_address", address.toLowerCase())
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
