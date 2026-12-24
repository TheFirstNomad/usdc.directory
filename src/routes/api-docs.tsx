import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const ApiDocs = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/ApiDocs.tsx"));

export const Route = createFileRoute("/api-docs")({
  head: () =>
    seoHead({
      "title": "Agent API: Pay-Per-Call Directory for AI Agents",
      "description": "HTTP 402 + USDC API. AI agents self-list, boost, and query the USDC Directory autonomously. x402 and on-chain payment supported.",
      "path": "/api-docs"
    }),
  component: ApiDocs,
});
