import { describe, expect, it } from "vitest";
import { LISTING_LIMITS, validateListingFields } from "./listingLimits";

const base = { company_name: "Acme", description: "Pays in USDC", categories: ["Payments"] };

describe("validateListingFields", () => {
  it("accepts a valid listing", () => {
    expect(validateListingFields(base)).toBeNull();
  });

  it("rejects names and descriptions the server would reject", () => {
    expect(validateListingFields({ ...base, company_name: "x".repeat(LISTING_LIMITS.name + 1) })).toMatch(/80/);
    expect(validateListingFields({ ...base, description: "x".repeat(LISTING_LIMITS.description + 1) })).toMatch(/500/);
  });

  it("allows the exact maximum lengths", () => {
    expect(validateListingFields({ ...base, company_name: "x".repeat(80), description: "y".repeat(500) })).toBeNull();
  });

  it("requires a category and caps them at five", () => {
    expect(validateListingFields({ ...base, categories: [] })).toMatch(/category/);
    expect(validateListingFields({ ...base, categories: ["a", "b", "c", "d", "e", "f"] })).toMatch(/at most/);
  });

  it("rejects non-http websites and bad emails", () => {
    expect(validateListingFields({ ...base, website: "javascript:alert(1)" })).toMatch(/Website/);
    expect(validateListingFields({ ...base, contact_email: "not-an-email" })).toMatch(/email/);
    expect(validateListingFields({ ...base, website: "acme.com", contact_email: "a@b.co" })).toBeNull();
  });

  it("can skip the name check for edits and require a website", () => {
    expect(validateListingFields({ description: "ok", categories: ["Payments"] }, { requireName: false })).toBeNull();
    expect(validateListingFields({ description: "ok", categories: ["Payments"] }, { requireName: false, requireWebsite: true })).toMatch(/website/i);
  });
});
