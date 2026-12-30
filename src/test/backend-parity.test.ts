import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// The paid API (supabase/functions) and the in-app server routes (src/lib/backend) each carry a
// copy of the payment verifier. Treasuries, token addresses and decimals must never drift apart.
const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");
const edge = read("supabase/functions/_shared/payment-verify.ts");
const app = read("src/lib/backend/payment-verify.ts");

const constant = (src: string, name: string) =>
  src.match(new RegExp(`${name}\\s*=\\s*"([^"]+)"`))?.[1];
const usdcByChain = (src: string) => {
  const out: Record<string, string> = {};
  for (const m of src.matchAll(
    /^\s*([a-z]+):\s*\{[^}]*usdc:\s*"(0x[0-9a-fA-F]{40})"/gm,
  ))
    if (m[1] && m[2]) out[m[1]] = m[2].toLowerCase();
  return out;
};

describe("payment verifier copies stay identical", () => {
  it.each([
    "EVM_TREASURY",
    "SOLANA_TREASURY",
    "SUI_TREASURY",
    "NEAR_TREASURY",
    "SOLANA_USDC_MINT",
    "SUI_USDC_TYPE",
    "NEAR_USDC_CONTRACT",
  ])("%s matches", (name) => {
    expect(constant(app, name)).toBeTruthy();
    expect(constant(app, name)).toBe(constant(edge, name));
  });

  it("every EVM chain uses the same USDC token", () => {
    const a = usdcByChain(app);
    expect(Object.keys(a).length).toBeGreaterThanOrEqual(9);
    expect(a).toEqual(usdcByChain(edge));
  });

  it("BNB's 18-decimal USDC is normalised in both", () => {
    for (const src of [edge, app]) {
      expect(src).toMatch(/bnb:[^\n]*usdcDecimals:\s*18/);
      expect(src).toContain("sumTransfersTo(");
    }
  });

  it("both copies claim a transaction once and release it on failure", () => {
    for (const src of [edge, app]) {
      expect(src).toContain("export async function claimPayment");
      expect(src).toContain("export async function releasePayment");
      expect(src).toContain('"23505"');
    }
  });
});
