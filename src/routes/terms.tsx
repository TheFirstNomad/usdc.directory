import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Terms = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Terms.tsx"));

export const Route = createFileRoute("/terms")({
  head: () =>
    seoHead({
      "title": "Terms of use",
      "description": "Terms for using USDC Directory, an independent directory of merchants and AI agents that accept USDC.",
      "path": "/terms"
    }),
  component: Terms,
});
