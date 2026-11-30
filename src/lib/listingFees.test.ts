import { describe, expect, it } from "vitest";
import { getListingFeeUsdc } from "./listingFees";

describe("getListingFeeUsdc", () => {
  it("charges 3 USDC for a standard listing", () => {
    expect(getListingFeeUsdc("listing", "standard")).toBe(3);
    expect(getListingFeeUsdc("listing", undefined)).toBe(3);
  });
  it("charges 28 USDC for a featured listing", () => {
    expect(getListingFeeUsdc("listing", "featured")).toBe(28);
  });
  it("charges 1 USDC for an update regardless of tier", () => {
    expect(getListingFeeUsdc("update")).toBe(1);
    expect(getListingFeeUsdc("update", "featured")).toBe(1);
  });
});
