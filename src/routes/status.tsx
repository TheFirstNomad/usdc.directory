import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Status = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Status.tsx"));

export const Route = createFileRoute("/status")({
  head: () =>
    seoHead({
      "title": "Network Status",
      "description": "Live status of the USDC Directory payment rails: nine supported USDC networks, the x402 payment manifest, and the paid agent API endpoint.",
      "path": "/status",
      "jsonLd": {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "USDC Directory Network Status",
        "url": "https://usdc.directory/status",
        "description": "Nine supported USDC payment networks, the live x402 manifest, and the paid agent API endpoint."
      }
    }),
  component: Status,
});
