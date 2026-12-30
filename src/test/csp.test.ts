import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { cspForMode, productionCsp } from "@/lib/csp";

const opts = { supabaseUrl: "https://ddhytszijvfejnymrwgd.supabase.co" };
const directive = (csp: string, name: string) =>
  csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `)) ?? "";

describe("production Content-Security-Policy", () => {
  it("allows scripts only from this site plus the request nonce", () => {
    const scriptSrc = directive(
      productionCsp({ ...opts, nonce: "abc123" }),
      "script-src",
    );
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

describe("connect-src covers every host the pages call from the browser", () => {
  const connect = directive(cspForMode("production", opts), "connect-src")
    .split(" ")
    .slice(1);

  it("allows the paid API host that the status page checks", () => {
    const status = readFileSync(
      resolve(__dirname, "../pages/Status.tsx"),
      "utf8",
    );
    const urls = [...status.matchAll(/fetch\(\s*([A-Z_]+)/g)].map((m) => m[1]);
    for (const name of urls.filter(
      (n): n is string => !!n && n.endsWith("_URL"),
    )) {
      const decl = status.match(
        new RegExp(`const ${name}\\s*=\\s*"(https?://[^"]+)"`),
      );
      if (!decl) continue;
      expect(connect, `${name} host must be in connect-src`).toContain(
        new URL(decl[1] ?? "").origin,
      );
    }
    expect(connect).toContain("https://api.usdc.directory");
  });

  it("allows the services the wallet and home ticker use", () => {
    for (const host of [
      "https://api.coingecko.com",
      "https://*.walletconnect.org",
      "https://rpc.mainnet.arc.io",
    ]) {
      expect(connect).toContain(host);
    }
  });

  it("does not open connect-src to everything in production", () => {
    for (const bad of ["https:", "*", "wss:", "data:", "blob:"])
      expect(connect).not.toContain(bad);
  });
});
