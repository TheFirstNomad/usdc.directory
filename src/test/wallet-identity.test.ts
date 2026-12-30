import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CANONICAL_ORIGIN, isCanonicalHost } from "@/lib/canonical";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("wallet identity", () => {
  const provider = read("src/components/Web3Provider.tsx");
  const walletConfig = read("src/lib/walletConfig.ts");

  it("announces the canonical origin on every host", () => {
    expect(CANONICAL_ORIGIN).toBe("https://usdc.directory");
    expect(provider).toMatch(/url:\s*CANONICAL_ORIGIN/);
    expect(provider).not.toContain("window.location.origin");
  });

  it("sends an icon that exists on the site", () => {
    const m = provider.match(/icons:\s*\[`\$\{CANONICAL_ORIGIN\}\/([^`?]+)`/);
    expect(m, "icon url").toBeTruthy();
    expect(existsSync(resolve(root, "public", m![1]!))).toBe(true);
  });

  it("has no project id hardcoded in app source", () => {
    expect(provider).not.toMatch(/[0-9a-f]{32}/);
    expect(walletConfig).not.toMatch(/[0-9a-f]{32}/);
    expect(walletConfig).toContain("VITE_WALLET_CONNECT_PROJECT_ID");
  });

  it("the build supplies the project id so the existing one keeps working", () => {
    const vite = read("vite.config.ts");
    expect(vite).toContain("DEFAULT_WALLET_CONNECT_PROJECT_ID");
    expect(vite).toContain('"import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID"');
    expect(vite).not.toContain("is required for production builds");
  });
});

describe("canonical host check", () => {
  it("accepts only the production hosts", () => {
    expect(isCanonicalHost("usdc.directory")).toBe(true);
    expect(isCanonicalHost("www.usdc.directory")).toBe(true);
    expect(isCanonicalHost("USDC.directory")).toBe(true);
    expect(
      isCanonicalHost("usdc-directory-for-global-merchants.lovable.app"),
    ).toBe(false);
    expect(isCanonicalHost("usdc.directory.evil.example")).toBe(false);
    expect(isCanonicalHost("localhost")).toBe(false);
  });

  it("the banner is mounted in the app", () => {
    expect(read("src/AppProviders.tsx")).toContain("<CanonicalHostBanner");
  });
});
