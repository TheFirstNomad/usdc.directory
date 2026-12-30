import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

describe("security.txt", () => {
  const txt = read("public/.well-known/security.txt");

  it("has the required fields", () => {
    expect(txt).toMatch(/^Contact: mailto:\S+@\S+$/m);
    expect(txt).toMatch(/^Expires: \d{4}-\d{2}-\d{2}T/m);
    expect(txt).toContain(
      "Canonical: https://usdc.directory/.well-known/security.txt",
    );
    expect(txt).toContain("Policy: https://usdc.directory/about#security");
  });

  it("expires in the future", () => {
    const expires = txt.match(/^Expires: (.+)$/m)![1];
    expect(new Date(expires ?? "").getTime()).toBeGreaterThan(Date.now());
  });
});

describe("how payments work box", () => {
  const box = read("src/components/PaymentExplainer.tsx");

  it("states plain transfer, no approvals, treasury and links to /fees", () => {
    expect(box).toContain("plain USDC transfer");
    expect(box).toContain("No token approvals");
    expect(box).toContain("EVM_TREASURY");
    expect(box).toContain('href="/fees"');
  });

  it.each([
    "src/pages/About.tsx",
    "src/components/ArcPaymentPanel.tsx",
    "src/pages/SubmitAIAgent.tsx",
    "src/pages/MyListings.tsx",
  ])("%s shows the box", (file) => {
    expect(read(file)).toContain("<PaymentExplainer");
  });

  it("About names the maintainer and links the source and security contact", () => {
    const about = read("src/pages/About.tsx");
    expect(about).toContain("TheFirstNomad");
    expect(about).toContain('id="security"');
    expect(about).toContain("/.well-known/security.txt");
  });
});

describe("circle-proxy is gone", () => {
  it("is not in the supabase config", () => {
    expect(read("supabase/config.toml")).not.toContain("circle-proxy");
  });
});

describe("footer status", () => {
  it("links to the live status page instead of claiming everything works", () => {
    const footer = readFileSync(
      resolve(__dirname, "../components/Footer.tsx"),
      "utf8",
    );
    expect(footer).not.toContain("All systems operational");
    expect(footer).toContain('href="/status"');
  });
});
