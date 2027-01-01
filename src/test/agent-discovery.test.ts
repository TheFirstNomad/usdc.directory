import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) =>
  readFileSync(resolve(__dirname, "../../public", p), "utf8");
const FILES = [
  "llms.txt",
  "llms-full.txt",
  "openapi.json",
  ".well-known/x402",
  ".well-known/agents.json",
  ".well-known/mcp.json",
  ".well-known/ai-plugin.json",
];

describe("agent discovery files", () => {
  it.each(FILES)(
    "%s never mentions the raw backend host or free previews",
    (f) => {
      const s = read(f);
      expect(s).not.toContain("supabase.co");
      expect(s.toLowerCase()).not.toContain("free preview");
    },
  );

  it("openapi servers point at the stable API host and include merchant search", () => {
    const o = JSON.parse(read("openapi.json"));
    expect(o.servers[0].url).toBe("https://api.usdc.directory");
    expect(o.paths["/merchants/search"]).toBeTruthy();
  });

  it("mcp.json lists the six paid tools at the stable host", () => {
    const m = JSON.parse(read(".well-known/mcp.json"));
    expect(m.url).toBe("https://api.usdc.directory/mcp");
    expect(m.tools.map((t: { price_usdc: string }) => t.price_usdc)).toEqual([
      "0.01",
      "0.01",
      "0.01",
      "0.01",
      "1",
      "5",
    ]);
  });
});

describe("agent docs and API stay consistent", () => {
  const src = (p: string) =>
    readFileSync(resolve(__dirname, "../..", p), "utf8");

  it("the docs page points agents at the stable API host, not the raw backend", () => {
    const docs = src("src/pages/ApiDocs.tsx");
    expect(docs).not.toContain("VITE_SUPABASE_URL");
    expect(docs).not.toContain("supabase.co");
    expect(docs).toContain('"https://api.usdc.directory"');
    expect(docs).toContain('"https://api.usdc.directory/mcp"');
  });

  it("x402 manifest endpoint paths match the OpenAPI paths", () => {
    const manifest = JSON.parse(read(".well-known/x402"));
    const openapi = JSON.parse(read("openapi.json"));
    for (const e of manifest.endpoints as Array<{
      path: string;
      method: string;
    }>) {
      expect(e.path.startsWith("/agents-api")).toBe(false);
      expect(openapi.paths[e.path]).toBeTruthy();
      expect(openapi.paths[e.path][e.method.toLowerCase()]).toBeTruthy();
    }
  });

  it("the paid API and the website agree on what counts as an agent", () => {
    const core = src("supabase/functions/_shared/agents-core.ts");
    const web = src("src/lib/categories.ts");
    expect(core).toContain(
      'AGENT_CATEGORIES = ["AI Agents", "AI Agents & Automation"]',
    );
    expect(core).not.toContain('.contains("categories", ["AI Agents"])');
    expect(web).toContain(
      'AGENT_CATEGORY_LABELS = ["AI Agents", "AI Agents & Automation"]',
    );
  });

  it("the MCP server refuses stream requests and describes its tools", () => {
    const mcp = src("supabase/functions/mcp/index.ts");
    expect(mcp).toContain("wantsEventStream");
    expect(mcp).toContain("status: 405");
    expect(mcp).toContain("annotations: toolAnnotations");
  });
});
