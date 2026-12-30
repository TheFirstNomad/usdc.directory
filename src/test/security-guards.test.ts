import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join } from "node:path";
import {
  FEE_AGENT_USDC,
  FEE_BOOST_USDC,
  FEE_FEATURED_USDC,
  FEE_STANDARD_USDC,
  FEE_UPDATE_USDC,
} from "@/lib/listingFees";

const root = resolve(__dirname, "../..");
const read = (p: string) => readFileSync(resolve(root, p), "utf8");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\./.test(name)) out.push(full);
  }
  return out;
}
const sources = walk(resolve(root, "src")).map((f) => ({
  f,
  text: readFileSync(f, "utf8"),
}));

describe("wallet request surface", () => {
  it("never asks for token approvals, permits or typed-data signatures", () => {
    for (const { f, text } of sources) {
      expect(text, f).not.toMatch(/functionName:\s*["']approve["']/);
      expect(text, f).not.toMatch(/name:\s*["']approve["']/);
      expect(text, f).not.toMatch(
        /setApprovalForAll|signTypedData|eth_sign\b|permit\(/,
      );
    }
  });

  it("does not override the global fetch", () => {
    for (const { f, text } of sources) {
      expect(text, f).not.toMatch(/(globalThis|window)\.fetch\s*=/);
    }
  });

  it("does not ship the Circle App Kit key to the browser", () => {
    for (const { f, text } of sources)
      expect(text, f).not.toContain("VITE_ARC_KIT_KEY");
  });
});

describe("fees match the edge functions", () => {
  const micro = (n: number) => `${n * 1_000_000}n`;
  const withUnderscores = (n: number) => `${n}_000_000n`;

  it("business listing, featured and update fees", () => {
    const src = read("src/lib/backend/submit-listing.ts");
    expect(src).toContain(
      `FEE_STANDARD    = ${withUnderscores(FEE_STANDARD_USDC)}`,
    );
    expect(src).toContain(
      `FEE_FEATURED    = ${withUnderscores(FEE_FEATURED_USDC)}`,
    );
    expect(src).toContain(
      `FEE_UPDATE      = ${withUnderscores(FEE_UPDATE_USDC)}`,
    );
    expect(micro(3)).toBe("3000000n");
  });

  it("agent listing fee", () => {
    expect(read("src/lib/backend/submit-ai-agent.ts")).toContain(
      `FEE_BASE_UNITS = ${withUnderscores(FEE_AGENT_USDC)}`,
    );
  });

  it("business boost fee", () => {
    expect(read("src/lib/backend/boost-listing.ts")).toContain(
      `BOOST_FEE_UNITS = ${withUnderscores(FEE_BOOST_USDC)}`,
    );
  });
});

describe("trust pages", () => {
  const routeFile = (path: string) => `src/routes/${path.slice(1)}.tsx`;
  const footer = read("src/components/Footer.tsx");

  it.each(["/privacy", "/terms", "/fees"])(
    "%s is routed and linked from the footer",
    (path) => {
      expect(read(routeFile(path))).toContain(`createFileRoute("${path}")`);
      expect(footer).toContain(`href="${path}"`);
    },
  );

  it("footer no longer points Privacy and Terms at Circle's legal pages", () => {
    expect(footer).not.toContain("circle.com/legal");
  });

  it("fees page lists the same treasury as the payment code", () => {
    expect(read("src/pages/Fees.tsx")).toContain("EVM_TREASURY");
  });
});

describe("browser build guards", () => {
  const read2 = (p: string) => readFileSync(resolve(__dirname, "../..", p), "utf8");

  it("maps the Node modules the wallet code needs to real browser packages", () => {
    const vite = read2("vite.config.ts");
    expect(vite).toContain("usdc-directory:browser-node-modules");
    for (const m of ["buffer", "events", "util", "string_decoder"]) expect(vite).toContain(`${m}: nodeModule(`);
    // Only the browser bundle; the Worker keeps the runtime's own modules.
    expect(vite).toContain('this.environment?.name !== "client"');
  });

  it("ships a bundle check for empty Node-module stubs", () => {
    expect(read2("scripts/check-bundle.mjs")).toContain("__vite-browser-external");
  });
});
