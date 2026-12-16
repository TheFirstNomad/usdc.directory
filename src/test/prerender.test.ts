import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderPage, merchantPage, escapeHtml, STATIC_PAGES } from "../../vite-plugins/prerender";

const root = resolve(__dirname, "../..");
const TEMPLATE = `<!doctype html><html><head>
<title>USDC Directory: Global Merchants and AI Agents Accepting USDC</title>
<meta name="description" content="Generic description">
<meta property="og:title" content="Generic" />
<meta property="og:description" content="Generic" />
<meta property="og:url" content="https://usdc.directory" />
<meta name="twitter:title" content="Generic" />
<meta name="twitter:description" content="Generic" />
</head><body><div id="root"></div><script type="module" src="/assets/index.js"></script></body></html>`;

describe("prerendered pages", () => {
  const page = STATIC_PAGES.find((p) => p.path === "/ai-agents")!;
  const html = renderPage(TEMPLATE, page, "https://usdc.directory");

  it("carries its own title, description, canonical and og url", () => {
    expect(html).toContain("<title>AI Agents Accepting USDC | USDC Directory</title>");
    expect(html).toContain('rel="canonical" href="https://usdc.directory/ai-agents"');
    expect(html).toContain('property="og:url" content="https://usdc.directory/ai-agents"');
    expect(html).not.toContain("Generic description");
  });
  it("keeps the app scripts and puts readable text inside the root", () => {
    expect(html).toContain('<script type="module" src="/assets/index.js"></script>');
    expect(html).toMatch(/<div id="root"><div data-static-fallback[^>]*><h1>/);
    expect(html).toContain("not affiliated with Circle");
  });
  it("marks JSON-LD so the app's head manager can replace it", () => {
    expect(html).toContain('type="application/ld+json" data-rh="true"');
  });
  it("covers every key public route with unique paths", () => {
    const paths = STATIC_PAGES.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of ["/about", "/ai-agents", "/api-docs", "/submit", "/submit/ai-agent", "/fees", "/privacy", "/terms"]) expect(paths).toContain(p);
  });
});

describe("merchant pages", () => {
  const id = "d281d350-9057-4f4e-b992-0373d9c2d3f3";
  it("escapes listing text", () => {
    const p = merchantPage({ id, name: "Acme <script>alert(1)</script>", description: 'Say "hi" & bye', website: "https://acme.example", categories: ["Payments"], region: "Global" }, "https://usdc.directory")!;
    const html = renderPage(TEMPLATE, p, "https://usdc.directory");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
    expect(p.path).toBe(`/merchant/${id}`);
  });
  it("drops unsafe links and invalid rows", () => {
    const p = merchantPage({ id, name: "Acme", description: "d", website: "javascript:alert(1)", categories: null, region: null }, "https://usdc.directory")!;
    expect(p.paragraphs.join(" ")).not.toContain("javascript:");
    expect(merchantPage({ id: "not-a-uuid", name: "x", description: "", website: null, categories: [], region: null }, "https://usdc.directory")).toBeNull();
    expect(merchantPage({ id, name: "  ", description: "", website: null, categories: [], region: null }, "https://usdc.directory")).toBeNull();
  });
  it("escapeHtml handles quotes", () => {
    expect(escapeHtml(`a"b'c<`)).toBe("a&quot;b&#39;c&lt;");
  });
});

describe("crawler-facing files", () => {
  const read = (p: string) => readFileSync(resolve(root, p), "utf8");
  it("robots.txt welcomes AI crawlers but hides private pages", () => {
    const r = read("public/robots.txt");
    for (const ua of ["GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-User", "PerplexityBot", "Google-Extended"]) expect(r).toContain(`User-agent: ${ua}`);
    for (const d of ["/admin/", "/my-listings", "/edit/", "/deployment-status"]) expect(r).toContain(`Disallow: ${d}`);
    expect(r).toContain("Sitemap: https://usdc.directory/sitemap.xml");
  });
  it("the sitemap generator lists the new public pages", () => {
    const g = read("scripts/generate-sitemap.ts");
    for (const p of ["/fees", "/terms", "/privacy", "/ai-agents", "/api-docs"]) expect(g).toContain(`path: "${p}"`);
  });
  it("llms.txt uses absolute markdown links", () => {
    const l = read("public/llms.txt");
    expect(l).toMatch(/^# USDC Directory/);
    expect(l).toContain("[OpenAPI spec](https://usdc.directory/openapi.json)");
    expect(l).toContain("[Full guide for agents](https://usdc.directory/llms-full.txt)");
  });
});
