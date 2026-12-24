import { describe, expect, it } from "vitest";

import { cspForMode, productionCsp } from "@/lib/csp";

const opts = { supabaseUrl: "https://ddhytszijvfejnymrwgd.supabase.co" };
const directive = (csp: string, name: string) =>
  csp.split(";").map((d) => d.trim()).find((d) => d.startsWith(`${name} `)) ?? "";

describe("production Content-Security-Policy", () => {
  it("allows scripts only from this site plus the request nonce", () => {
    const scriptSrc = directive(productionCsp({ ...opts, nonce: "abc123" }), "script-src");
    expect(scriptSrc).toBe("script-src 'self' 'nonce-abc123'");
  });

  it("keeps script-src and frame-src on an explicit host list", () => {
    const csp = cspForMode("production", opts);
    for (const name of ["script-src", "frame-src"]) {
      const sources = directive(csp, name).split(" ").slice(1);
      expect(sources).not.toContain("https:");
      expect(sources).not.toContain("*");
      expect(sources).not.toContain("'unsafe-inline'");
      expect(sources).not.toContain("'unsafe-eval'");
    }
  });
});
