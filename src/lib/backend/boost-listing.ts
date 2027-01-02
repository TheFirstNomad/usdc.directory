// Moved from the former backend function "boost-listing" (same checks, same responses).
import { adminClient } from "./supabase-admin";
// Get Featured: list your business in the Featured carousel for 30 days.
// Payment is 25 USDC on-chain. The transaction is verified on-chain (amounts
// normalised to 6-decimal USDC, so BNB's 18-decimal USDC cannot underpay), is
// consumed exactly once across ALL paid features, and only then is the boost
// applied. Transactions are public, so the caller must also sign a message with the
// wallet that paid: knowing a transaction hash is never enough to spend it. Paying sets featured=true automatically, no admin action needed.
import { verifyUsdcPayment, claimPayment, releasePayment, normalizeChainKey } from "./payment-verify";
import { verifyOwnerProof } from "./owner-proof";
import { MAX_FEATURED_SLOTS } from "../featuredLimits";

const corsHeaders: Record<string, string> = {};

const BOOST_FEE_UNITS = 25_000_000n; // 25 USDC (6-decimal base units)
const BOOST_DAYS = 30;
/** Payment states of listings that are visible in the directory. */
const PUBLISHED_STATUSES = ["confirmed", "finished", "sending"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the body is validated field by field below
    let parsed: Record<string, any>;
    try { parsed = await req.json(); } catch { return json({ error: "Request body must be valid JSON" }, 400); }
    const { partner_id, wallet_address, payment_tx, chain, message, signature } = parsed ?? {};
    if (!partner_id || !wallet_address || !payment_tx) {
      return json({ error: "partner_id, wallet_address, payment_tx required" }, 400);
    }
    if (typeof partner_id !== "string" || !UUID_RE.test(partner_id)) {
      return json({ error: "Invalid partner_id" }, 400);
    }
    if (typeof payment_tx !== "string" || payment_tx.length < 16 || payment_tx.length > 120) {
      return json({ error: "Invalid payment_tx" }, 400);
    }

    // Auth: the caller proves control of the wallet before anything else is checked.
    if (!message || !signature) {
      return json({ error: "Sign in with the wallet that paid to apply this boost. Your payment was not used." }, 401);
    }
    const proof = await verifyOwnerProof({ address: wallet_address, message, signature });
    if (!proof.ok) return json({ error: proof.error }, proof.status);

    const chainKey = normalizeChainKey(chain ?? "arc");

    const supabase = adminClient();

    // Active featured slots, not counting this listing (it may already hold one).
    const countActive = async () => {
      const now = new Date().toISOString();
      const { count } = await supabase
        .from("partners")
        .select("id", { count: "exact", head: true })
        .eq("featured", true)
        .neq("id", partner_id)
        .or(`boosted_until.is.null,boosted_until.gt.${now}`);
      return count ?? 0;
    };
    // Verify the on-chain USDC transfer to the treasury
    const verified = await verifyUsdcPayment(chainKey, payment_tx, BOOST_FEE_UNITS, { signerHint: proof.address });
    if (!verified.ok) {
      console.warn("boost-listing payment verification failed:", verified.error);
      return json({ error: `Payment verification failed: ${verified.error}` }, 402);
    }

    // Auth: the payer wallet must be the signed-in wallet and the listing owner
    const verifiedPayer = String(verified.payer ?? "").toLowerCase();
    if (!verifiedPayer || verifiedPayer === "unknown") {
      return json({ error: "Could not determine the paying wallet from the transaction" }, 402);
    }

    const notOwner = () =>
      json({ error: "The paying wallet does not own a published listing with this id. Your payment was not used." }, 403);
    if (verifiedPayer !== proof.address) return notOwner();

    // The listing is looked up only now, and a missing, unpublished or
    // someone else's listing all get the same answer, so this endpoint never
    // reveals whether an unpublished listing exists.
    const { data: partner, error: pErr } = await supabase
      .from("partners")
      .select("id, wallet_address, featured, boosted_until")
      .eq("id", partner_id)
      .in("payment_status", PUBLISHED_STATUSES)
      .maybeSingle();
    if (pErr) {
      console.error("boost-listing lookup failed:", pErr.message);
      return json({ error: "Listing lookup unavailable, please retry shortly" }, 503);
    }
    if (!partner || (partner.wallet_address || "").toLowerCase() !== verifiedPayer) {
      return notOwner();
    }

    if ((await countActive()) >= MAX_FEATURED_SLOTS) {
      return json({ error: `All ${MAX_FEATURED_SLOTS} featured slots are currently taken. Your payment was not used; retry later or contact us.` }, 409);
    }

    // Consume the transaction exactly once across every paid feature.
    const claim = await claimPayment(supabase, chainKey, payment_tx, "boost-listing", {
      amountUsdc: Number(BOOST_FEE_UNITS) / 1_000_000,
      payer: verifiedPayer,
    });
    if (!claim.ok) {
      return claim.reason === "used"
        ? json({ error: "This transaction was already used for a paid action" }, 409)
        : json({ error: "Payment ledger unavailable, please retry shortly" }, 503);
    }

    // Re-check the slot cap now that the payment is claimed (closes the race window).
    if ((await countActive()) >= MAX_FEATURED_SLOTS) {
      await releasePayment(supabase, chainKey, payment_tx);
      return json({ error: "The last featured slot was just taken. Your payment was not used; retry later or contact us." }, 409);
    }

    // A boost on an already-boosted listing extends the window instead of resetting it.
    const currentEnd = partner.boosted_until ? new Date(partner.boosted_until).getTime() : 0;
    const base = Math.max(Date.now(), Number.isFinite(currentEnd) ? currentEnd : 0);
    const expiresAt = new Date(base + BOOST_DAYS * 24 * 60 * 60 * 1000).toISOString();

    // Record the boost (micro-USDC base units, same unit as the agent API).
    const { error: bErr } = await supabase.from("agent_boosts").insert({
      partner_id,
      chain: chainKey,
      amount_usdc: BOOST_FEE_UNITS.toString(),
      payment_id: payment_tx,
      expires_at: expiresAt,
    });
    if (bErr) {
      console.error("Boost record insert failed:", bErr.message);
      await releasePayment(supabase, chainKey, payment_tx);
      return json({ error: "Failed to apply boost. Your payment was not used; please retry." }, 500);
    }

    // Set featured=true and boosted_until: paying = carousel slot automatically
    const { error: uErr } = await supabase
      .from("partners")
      .update({ featured: true, boosted_until: expiresAt })
      .eq("id", partner_id);
    if (uErr) {
      console.error("Boost update failed:", uErr.message);
      await supabase.from("agent_boosts").delete().eq("payment_id", payment_tx);
      await releasePayment(supabase, chainKey, payment_tx);
      return json({ error: "Failed to apply boost. Your payment was not used; please retry." }, 500);
    }

    return json({ id: partner_id, boosted_until: expiresAt, featured: true });
  } catch (err) {
    console.error("boost-listing error:", err);
    return json({ error: "Internal server error" }, 500);
  }
}
