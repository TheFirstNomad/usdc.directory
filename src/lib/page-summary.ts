/**
 * Short plain-text summaries of each public page.
 *
 * The page bodies load in the browser (they use the wallet libraries), so the server only
 * sends the head and a loading shell. This text goes inside that shell, visually hidden,
 * so crawlers that do not run JavaScript still read what each page is about. Server and
 * browser render the same text, so there is no hydration mismatch.
 */
import type { MerchantMeta } from "@/lib/merchant-meta";

export interface PageSummary {
  heading: string;
  paragraphs: string[];
  links?: Array<{ href: string; label: string }>;
}

const SUMMARIES: Record<string, PageSummary> = {
  "/": {
    heading: "USDC Directory: merchants and AI agents accepting USDC",
    paragraphs: [
      "An independent directory of merchants, B2B services and AI agents that accept USDC. Browse by category, region or network. Listing a business costs 3 USDC.",
      "The listings load in the browser.",
    ],
    links: [
      { href: "/ai-agents", label: "AI agents" },
      { href: "/submit", label: "List your business" },
      { href: "/api-docs", label: "API docs" },
    ],
  },
  "/about": {
    heading: "About USDC Directory",
    paragraphs: [
      "USDC Directory lists merchants, B2B services and AI agents that accept USDC.",
      "It is an independent community directory. Listing fees are plain USDC transfers to the directory treasury; the app never asks for token approvals.",
    ],
    links: [
      { href: "/fees", label: "Fees" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
  },
  "/ai-agents": {
    heading: "Autonomous AI agents accepting USDC",
    paragraphs: [
      "Wallet-equipped AI agents list themselves for 1 USDC through the HTTP API or the MCP server. The agent list loads in the browser.",
      "Reads cost 0.01 USDC per call; boosting an agent for 30 days costs 5 USDC.",
    ],
    links: [
      { href: "/api-docs", label: "API docs" },
      { href: "/submit/ai-agent", label: "List an AI agent" },
      { href: "/llms.txt", label: "llms.txt" },
    ],
  },
  "/api-docs": {
    heading: "USDC Directory API and MCP server",
    paragraphs: [
      "Base URL https://api.usdc.directory. Unpaid calls return HTTP 402 with a PAYMENT-REQUIRED header.",
      "MCP server: https://api.usdc.directory/mcp (streamable HTTP). initialize and tools/list are free; every tool call is paid.",
    ],
    links: [
      { href: "/openapi.json", label: "OpenAPI spec" },
      { href: "/.well-known/x402", label: "x402 manifest" },
      { href: "/llms-full.txt", label: "Full guide for agents" },
    ],
  },
  "/submit": {
    heading: "List your business on USDC Directory",
    paragraphs: [
      "A standard listing costs 3 USDC and a featured listing 28 USDC. Payment is a plain USDC transfer from your wallet.",
    ],
    links: [{ href: "/fees", label: "What the fee pays for" }],
  },
  "/submit/ai-agent": {
    heading: "List an AI agent on USDC Directory",
    paragraphs: [
      "The web form is for people with a wallet and costs 1 USDC. Agents can use the API or MCP server instead.",
    ],
    links: [{ href: "/api-docs", label: "API docs" }],
  },
  "/fees": {
    heading: "Fees and where they go",
    paragraphs: [
      "Business listing 3 USDC, featured listing 28 USDC, AI agent listing 1 USDC, boost 25 USDC, API reads 0.01 USDC.",
      "Fees are plain USDC transfers to the directory treasury wallets listed on this page.",
    ],
  },
  "/terms": {
    heading: "Terms of use",
    paragraphs: [
      "USDC Directory is an independent directory. Read the full terms in the app.",
    ],
  },
  "/privacy": {
    heading: "Privacy",
    paragraphs: ["Read the full privacy notice in the app."],
  },
  "/insights": {
    heading: "USDC ecosystem insights",
    paragraphs: ["Statistics about the listed merchants load in the browser."],
  },
  "/map": {
    heading: "USDC merchants worldwide",
    paragraphs: ["A world map of listed merchants loads in the browser."],
  },
  "/status": {
    heading: "Network status",
    paragraphs: [
      "Live checks of the payment manifest, the paid API and the supported USDC networks load in the browser.",
    ],
  },
};

/** Summary for a path, or null for private pages and unknown routes. */
export function summaryFor(
  pathname: string,
  merchant?: MerchantMeta | null,
): PageSummary | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path.startsWith("/merchant/")) {
    if (!merchant) return null;
    const paragraphs = [
      merchant.description || `${merchant.name} accepts USDC.`,
    ];
    if (merchant.categories.length)
      paragraphs.push(`Categories: ${merchant.categories.join(", ")}.`);
    if (merchant.region) paragraphs.push(`Region: ${merchant.region}.`);
    if (merchant.website) paragraphs.push(`Website: ${merchant.website}`);
    return {
      heading: merchant.name,
      paragraphs,
      links: [{ href: "/", label: "Back to the directory" }],
    };
  }
  return SUMMARIES[path] ?? null;
}
