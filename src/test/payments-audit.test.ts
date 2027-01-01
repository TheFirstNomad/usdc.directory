import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import { LISTING_CATEGORIES, LEGACY_CATEGORIES, isAllowedCategory, unknownCategories, MAX_LISTING_CATEGORIES } from "@/lib/categories";
import { CATEGORIES } from "@/lib/partners";
import { validateListingFields } from "@/lib/listingLimits";
import { buildOwnerMessage, parseOwnerMessage, isFreshOwnerMessage, OWNER_SESSION_MAX_AGE_MS } from "@/lib/ownerSession";
import { computeRevenue, ledgerBucket } from "@/lib/adminRevenue";
import { canonicalWallet } from "../../supabase/functions/_shared/input-safety";
import { SaveError, persistWithConfirmationRetry } from "@/lib/listingApi";

const read = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");

describe("categories: the form and the server use one list", () => {
  it("every category the form offers is accepted", () => {
    for (const c of CATEGORIES) expect(isAllowedCategory(c), c).toBe(true);
    expect(CATEGORIES).toEqual([...LISTING_CATEGORIES]);
  });

  it("names already stored on listings stay accepted", () => {
    for (const c of LEGACY_CATEGORIES) expect(isAllowedCategory(c), c).toBe(true);
    for (const c of ["Exchanges", "Fintechs", "Infrastructure Providers", "AI Agents & Automation"]) expect(isAllowedCategory(c)).toBe(true);
  });

  it("agent capability tags are accepted, junk is not", () => {
    expect(isAllowedCategory("AI: payments")).toBe(true);
    expect(isAllowedCategory("AI: defi")).toBe(true);
    for (const bad of ["", "ai: payments", "AI:", "AI: <script>", "Made up", "AI: " + "x".repeat(40)]) expect(isAllowedCategory(bad), bad).toBe(false);
    expect(unknownCategories(["Payments", "Nope", "AI: search"])).toEqual(["Nope"]);
  });

  it("the server validates with the shared list (no private copy)", () => {
    const server = read("src/lib/backend/submit-listing.ts");
    expect(server).toContain('from "../categories"');
    expect(server).not.toContain("const ALLOWED_CATEGORIES");
    expect(server).toContain("MAX_LISTING_CATEGORIES");
  });

  it("the form refuses an unknown category before anyone pays", () => {
    const f = { company_name: "Acme", description: "d", website: "https://a.example", categories: ["Exchange", "Bogus"] };
    expect(validateListingFields(f)).toMatch(/Bogus/);
    expect(validateListingFields({ ...f, categories: ["Exchange", "Travel"] })).toBeNull();
  });

  it("an agent listing with five tags can still be edited", () => {
    const cats = ["AI Agents", "AI: payments", "AI: search", "AI: trading", "AI: data", "AI: defi"];
    expect(cats.length).toBeLessThanOrEqual(MAX_LISTING_CATEGORIES);
    expect(validateListingFields({ description: "d", website: "https://a.example", categories: cats }, { requireName: false, requireWebsite: true, maxCategories: MAX_LISTING_CATEGORIES })).toBeNull();
    // A new listing from the form keeps the smaller limit.
    expect(validateListingFields({ company_name: "A", description: "d", categories: cats })).toMatch(/at most 5/);
  });
});

describe("owner sign-in for My Listings and edits", () => {
  const account = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");

  it("builds a plain-text message that parses back", () => {
    const issued = "2027-01-01T10:00:00.000Z";
    const msg = buildOwnerMessage(account.address, issued);
    expect(msg).toContain("does not send funds or approve anything");
    expect(parseOwnerMessage(msg)).toEqual({ address: account.address.toLowerCase(), issuedAt: issued });
    expect(parseOwnerMessage(msg + "\nextra")).toBeNull();
    expect(parseOwnerMessage("hello")).toBeNull();
  });

  it("accepts a fresh message and rejects old, future and garbage times", () => {
    const now = Date.parse("2027-01-01T12:00:00.000Z");
    expect(isFreshOwnerMessage("2027-01-01T11:30:00.000Z", now)).toBe(true);
    expect(isFreshOwnerMessage(new Date(now - OWNER_SESSION_MAX_AGE_MS - 1000).toISOString(), now)).toBe(false);
    expect(isFreshOwnerMessage("2027-01-01T13:00:00.000Z", now)).toBe(false);
    expect(isFreshOwnerMessage("not a date", now)).toBe(false);
  });

  it("a real wallet signature verifies on the server side check", async () => {
    const { verifyMessage } = await import("viem");
    const message = buildOwnerMessage(account.address, new Date().toISOString());
    const signature = await account.signMessage({ message });
    expect(await verifyMessage({ address: account.address, message, signature })).toBe(true);
    const other = privateKeyToAccount("0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba");
    expect(await verifyMessage({ address: other.address, message, signature })).toBe(false);
  });

  it("the pages no longer call the database functions that were closed to the public", () => {
    for (const f of ["src/pages/MyListings.tsx", "src/pages/EditListing.tsx"]) {
      const src = read(f);
      expect(src).not.toContain("get_my_listings");
      expect(src).not.toContain("is_listing_owner");
    }
    expect(read("src/routes/api/my-listings.ts")).toContain('"/api/my-listings"');
  });
});

describe("payment recovery", () => {
  it("the transfer hook reports the hash at broadcast and survives a failed confirmation wait", () => {
    const hook = read("src/hooks/useUsdcTransfer.ts");
    expect(hook).toContain("onBroadcast?.(hash)");
    expect(hook).toContain("Could not confirm the payment yet");
  });

  it("pay pages store the hash before anything can fail", () => {
    expect(read("src/components/ArcPaymentPanel.tsx")).toContain("savePendingPayment");
    expect(read("src/components/ArcPaymentPanel.tsx")).toContain("Save with my existing payment");
    expect(read("src/pages/MyListings.tsx")).toContain("onBroadcast");
    expect(read("src/pages/SubmitAIAgent.tsx")).toContain("onBroadcast");
  });

  it("boost checks for a free slot before charging", () => {
    expect(read("src/pages/MyListings.tsx")).toContain("hasFreeFeaturedSlot");
    expect(read("src/pages/Submit.tsx")).toContain("hasFreeFeaturedSlot");
  });

  it("a refused listing (400) is not retried blindly, a slow chain (402/503) is", async () => {
    expect(new SaveError("bad", 400).isValidation).toBe(true);
    expect(new SaveError("slow", 402).isValidation).toBe(false);
    let calls = 0;
    const orig = globalThis.fetch;
    globalThis.fetch = (async () => {
      calls++;
      return calls < 3
        ? new Response(JSON.stringify({ error: "Payment verification failed: RPC error: not found" }), { status: 402 })
        : new Response(JSON.stringify({ success: true }), { status: 200 });
    }) as typeof fetch;
    try {
      const r = await persistWithConfirmationRetry("listing", "0x" + "a".repeat(64), "0x1", {}, "arc", { delayMs: 1 });
      expect(r).toEqual({ success: true });
      expect(calls).toBe(3);
      calls = 0;
      globalThis.fetch = (async () => { calls++; return new Response(JSON.stringify({ error: "Invalid category: X" }), { status: 400 }); }) as typeof fetch;
      await expect(persistWithConfirmationRetry("listing", "0x" + "b".repeat(64), "0x1", {}, "arc", { delayMs: 1 })).rejects.toThrow(/Invalid category/);
      expect(calls).toBe(1);
    } finally {
      globalThis.fetch = orig;
    }
  });
});

describe("wallet address form", () => {
  it("keeps Solana case, lowercases the rest", () => {
    expect(canonicalWallet("0xAbCdEf1234567890aBcDeF1234567890abCDef12")).toBe("0xabcdef1234567890abcdef1234567890abcdef12");
    expect(canonicalWallet("4RsopWwQuDLjNC4AdCd3Uzq7w58i9FoE69EgNTB3d4Be")).toBe("4RsopWwQuDLjNC4AdCd3Uzq7w58i9FoE69EgNTB3d4Be");
    expect(canonicalWallet("Alice.NEAR")).toBe("alice.near");
  });
  it("business listings store the canonical form", () => {
    expect(read("src/lib/backend/submit-listing.ts")).toContain("canonicalWallet(String(verification.payer))");
  });
});

describe("admin revenue", () => {
  const now = new Date("2027-01-15T12:00:00.000Z");
  const subs = [
    { created_at: "2027-01-15T01:00:00.000Z", payment_amount: 3 },
    { created_at: "2027-01-03T01:00:00.000Z", payment_amount: "28" },
    { created_at: "2026-12-01T01:00:00.000Z", payment_amount: null }, // older row: default 3
  ];
  const ledger = [
    { created_at: "2027-01-15T02:00:00.000Z", feature: "boost-listing", amount_usdc: 25 },
    { created_at: "2027-01-10T02:00:00.000Z", feature: "submit-ai-agent", amount_usdc: 1 },
    { created_at: "2027-01-10T03:00:00.000Z", feature: "api:GET /agents", amount_usdc: "0.01" },
    { created_at: "2027-01-10T04:00:00.000Z", feature: "submit-listing:listing", amount_usdc: 3 }, // already in submissions
    { created_at: "2026-11-01T04:00:00.000Z", feature: "legacy-boost", amount_usdc: null },
  ];
  const r = computeRevenue(subs, ledger, now);

  it("adds every paid feature once", () => {
    expect(r.breakdown).toEqual({ listings: 34, agents: 1, boosts: 25, api: 0.01 });
    expect(r.totalRevenue).toBeCloseTo(60.01, 6);
  });
  it("buckets by day and month in UTC", () => {
    expect(r.revenueToday).toBeCloseTo(28, 6);
    expect(r.revenueMonth).toBeCloseTo(57.01, 6);
  });
  it("ignores rows that would double count or have no amount", () => {
    expect(ledgerBucket("submit-listing:update")).toBeNull();
    expect(ledgerBucket("legacy-api")).toBeNull();
    expect(ledgerBucket("api:POST /agents")).toBe("api");
  });
});

describe("paid-action ledger", () => {
  it("records amount and payer after the claim, never as part of it", () => {
    for (const f of ["src/lib/backend/payment-verify.ts", "supabase/functions/_shared/payment-verify.ts"]) {
      const src = read(f);
      expect(src).toContain("amountUsdc");
      expect(src).toContain("could not record amount/payer");
    }
    for (const f of ["src/lib/backend/submit-listing.ts", "src/lib/backend/submit-ai-agent.ts", "src/lib/backend/boost-listing.ts", "supabase/functions/_shared/agents-core.ts"]) {
      expect(read(f)).toContain("amountUsdc");
    }
  });
  it("the database update is additive and mirrored for both migration folders", () => {
    const sql = read("supabase/migrations/20270101000001_used_payments_amounts.sql");
    expect(sql).toContain("ADD COLUMN IF NOT EXISTS amount_usdc");
    expect(sql).not.toMatch(/DROP|TRUNCATE|DELETE/i);
    expect(read("drizzle/migrations/0005_used_payments_amounts.sql")).toBe(sql);
  });
});

describe("featured slots", () => {
  it("client and server share one cap", () => {
    expect(read("src/lib/featuredLimits.ts")).toContain("MAX_FEATURED_SLOTS = 8");
    expect(read("src/lib/backend/boost-listing.ts")).toContain("../featuredLimits");
    expect(read("src/lib/backend/submit-listing.ts")).toContain("../featuredLimits");
  });
});
