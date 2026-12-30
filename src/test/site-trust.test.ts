import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { INDEPENDENCE_NOTICE } from "@/lib/independence";
import { productionCsp } from "@/lib/csp";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("independence from Circle is stated", () => {
  it("notice says the site is not affiliated with, endorsed by or operated by Circle", () => {
    expect(INDEPENDENCE_NOTICE).toContain("independent");
    expect(INDEPENDENCE_NOTICE).toContain(
      "Not affiliated with, endorsed by or operated by Circle",
    );
  });

  it.each([
    "src/components/Footer.tsx",
    "src/pages/About.tsx",
    "src/components/ArcPaymentPanel.tsx",
    "src/pages/SubmitAIAgent.tsx",
  ])("%s renders the notice", (file) => {
    expect(read(file)).toContain("<IndependenceNotice");
  });

  it.each([
    "src/routes/__root.tsx",
    "public/manifest.webmanifest",
    "public/llms.txt",
    "public/openapi.json",
  ])("%s tells scanners the site is not affiliated with Circle", (file) => {
    expect(read(file).toLowerCase()).toContain("not affiliated with");
  });
});

describe("wallet connection identity", () => {
  const provider = read("src/components/Web3Provider.tsx");

  it("sends wallets an icon that exists on the site", () => {
    const icon = provider.match(
      /icons:\s*\[`\$\{CANONICAL_ORIGIN\}\/([^`?]+)`/,
    );
    expect(icon, "icon url").toBeTruthy();
    expect(existsSync(resolve(root, "public", icon![1]!))).toBe(true);
  });

  it("describes itself as independent", () => {
    expect(provider).toContain("Not affiliated with Circle");
  });
});

describe("script safety rules", () => {
  // The CSP is sent as a response header by src/start.ts using src/lib/csp.ts (strict in production).
  const csp = productionCsp({
    supabaseUrl: "https://ddhytszijvfejnymrwgd.supabase.co",
  });
  const directive = (name: string) =>
    csp
      .split(";")
      .map((d) => d.trim())
      .find((d) => d.startsWith(name + " "))!
      .split(/\s+/)
      .slice(1);

  it("does not allow scripts from any outside address", () => {
    const sources = directive("script-src");
    expect(sources).not.toContain("https:");
    expect(sources).not.toContain("*");
    expect(sources).not.toContain("http:");
  });

  it("does not allow frames from any outside address", () => {
    expect(directive("frame-src")).not.toContain("https:");
  });

  it("allows the wallet window font", () => {
    expect(directive("font-src")).toContain("https://fonts.reown.com");
  });
});
