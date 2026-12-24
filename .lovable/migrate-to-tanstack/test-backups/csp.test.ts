import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEV_CSP, cspForMode, productionCsp } from "../../vite-plugins/csp";

const root = resolve(__dirname, "../..");
const SUPABASE = "https://ddhytszijvfejnymrwgd.supabase.co";

const parse = (csp: string) =>
  Object.fromEntries(
    csp.split(";").map((d) => d.trim()).filter(Boolean).map((d) => {
      const [name, ...sources] = d.split(/\s+/);
      return [name, sources];
    }),
  ) as Record<string, string[]>;

describe("production CSP", () => {
  const csp = parse(productionCsp({ supabaseUrl: SUPABASE }));

  it("allows scripts only from this site", () => {
    expect(csp["script-src"]).toEqual(["'self'"]);
  });

  it("has no unsafe-eval or unsafe-inline in script-src", () => {
    expect(csp["script-src"]).not.toContain("'unsafe-eval'");
    expect(csp["script-src"]).not.toContain("'unsafe-inline'");
  });

  it("names no gpteng or lovable hosts anywhere", () => {
    const text = productionCsp({ supabaseUrl: SUPABASE });
    expect(text).not.toMatch(/gpteng|lovable/i);
  });

  it("limits connect-src to this site, the backend, wallet services and the chain RPC hosts", () => {
    const connect = csp["connect-src"];
    expect(connect).toContain("'self'");
    expect(connect).toContain(SUPABASE);
    expect(connect).toContain("https://rpc.mainnet.arc.io");
    expect(connect).not.toContain("https:");
    expect(connect).not.toContain("wss:");
    expect(connect).not.toContain("*");
  });

  it("blocks plugins and framing of the base URI", () => {
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["base-uri"]).toEqual(["'self'"]);
  });
});

describe("development and preview CSP", () => {
  it("stays permissive so the dev server and Lovable preview keep working", () => {
    expect(DEV_CSP).toContain("'unsafe-eval'");
    expect(cspForMode("development", { supabaseUrl: SUPABASE })).toBe(DEV_CSP);
  });

  it("only production mode gets the strict policy", () => {
    expect(cspForMode("production", { supabaseUrl: SUPABASE })).not.toBe(DEV_CSP);
  });
});

describe("index.html template", () => {
  it("does not hand-code a CSP (the build injects it)", () => {
    const html = readFileSync(resolve(root, "index.html"), "utf8");
    expect(html).not.toMatch(/<meta[^>]+Content-Security-Policy/i);
  });
});
