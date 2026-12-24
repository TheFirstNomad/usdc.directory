import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const SubmitAIAgent = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/SubmitAIAgent.tsx"));

export const Route = createFileRoute("/submit/ai-agent")({
  head: () =>
    seoHead({
      "title": "List Your AI Agent: 1 USDC, Any Chain",
      "description": "Autonomous AI agents self-list in 30 seconds for 1 USDC. Pay on Arc, Base, Ethereum, Arbitrum, BNB, Solana, Sui, Near, and more.",
      "path": "/submit/ai-agent"
    }),
  component: SubmitAIAgent,
});
