import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Submit = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Submit.tsx"));

export const Route = createFileRoute("/submit/")({
  head: () =>
    seoHead({
      "title": "List Your Business: 3 USDC, Any Chain",
      "description": "Self-list on USDC Directory for 3 USDC. Pay on Arc, Base, Ethereum, Arbitrum, Optimism, Polygon, BNB, Linea, Solana, Sui, or Near.",
      "path": "/submit"
    }),
  component: Submit,
});
