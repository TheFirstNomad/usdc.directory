import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderToString } from "react-dom/server";
import { summaryFor } from "@/lib/page-summary";
import StaticSummary from "@/components/StaticSummary";

const read = (p: string) =>
  readFileSync(resolve(__dirname, "../..", p), "utf8");

describe("page text for crawlers", () => {
  it.each([
    "/",
    "/about",
    "/ai-agents",
    "/api-docs",
    "/submit",
    "/submit/ai-agent",
    "/fees",
    "/terms",
    "/privacy",
    "/insights",
    "/map",
    "/status",
  ])("%s has a summary", (path) => {
    const s = summaryFor(path);
    expect(s?.heading.length).toBeGreaterThan(5);
    expect(s?.paragraphs.length).toBeGreaterThan(0);
  });

  it("private and unknown pages get nothing", () => {
    for (const p of [
      "/admin/payments",
      "/my-listings",
      "/edit/abc",
      "/deployment-status",
      "/nope",
    ])
      expect(summaryFor(p)).toBeNull();
  });

  it("summaries quote the same prices as the fee constants", () => {
    const fees = summaryFor("/fees")!.paragraphs.join(" ");
    for (const price of ["3 USDC", "28 USDC", "1 USDC", "25 USDC", "0.01 USDC"])
      expect(fees).toContain(price);
  });

  it("merchant pages use the listing's own text and tolerate a missing listing", () => {
    const m = {
      id: "d281d350-9057-4f4e-b992-0373d9c2d3f3",
      name: "Acme",
      description: "Pay with USDC.",
      website: "https://acme.example",
      categories: ["Payments"],
      region: "Global",
    };
    const s = summaryFor(`/merchant/${m.id}`, m)!;
    expect(s.heading).toBe("Acme");
    expect(s.paragraphs.join(" ")).toContain("Payments");
    expect(summaryFor(`/merchant/${m.id}`, null)).toBeNull();
  });

  it("renders as escaped hidden text with the independence line", () => {
    const m = {
      id: "d281d350-9057-4f4e-b992-0373d9c2d3f3",
      name: "<img src=x>",
      description: "a & b",
      website: null,
      categories: [],
      region: null,
    };
    const html = renderToString(
      <StaticSummary pathname={`/merchant/${m.id}`} merchant={m} />,
    );
    expect(html).toContain('class="sr-only"');
    expect(html).not.toContain("<img src=x>");
    expect(html).toContain("not affiliated with Circle");
  });

  it("the root route puts it inside the loading shell", () => {
    const root = read("src/routes/__root.tsx");
    expect(root).toContain("shellExtra={<StaticSummary");
    expect(read("src/components/AppBootstrap.tsx")).toContain("{shellExtra}");
  });
});
