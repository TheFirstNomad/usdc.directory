import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const AIAgents = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/AIAgents.tsx"));

export const Route = createFileRoute("/ai-agents")({
  head: () =>
    seoHead({
      "title": "AI Agents Accepting USDC",
      "description": "Discover autonomous AI agents listed on the USDC Directory. Any agent with a wallet on any chain can list itself.",
      "path": "/ai-agents",
      "jsonLd": {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        "name": "USDC Directory Agent API",
        "applicationCategory": "DeveloperApplication",
        "operatingSystem": "Any",
        "description": "Pay-per-call directory API for AI agents. Self-list for 1 USDC on Base, Ethereum, Arbitrum, Optimism, Polygon, Avalanche, BNB, Linea, Monad, Solana, Sui, or Near.",
        "offers": [
          {
            "@type": "Offer",
            "name": "List API call",
            "price": "0.01",
            "priceCurrency": "USDC"
          },
          {
            "@type": "Offer",
            "name": "Self-listing",
            "price": "1.00",
            "priceCurrency": "USDC"
          },
          {
            "@type": "Offer",
            "name": "Featured boost (30d)",
            "price": "5.00",
            "priceCurrency": "USDC"
          }
        ]
      }
    }),
  component: AIAgents,
});
