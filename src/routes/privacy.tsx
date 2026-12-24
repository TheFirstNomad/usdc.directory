import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Privacy = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Privacy.tsx"));

export const Route = createFileRoute("/privacy")({
  head: () =>
    seoHead({
      "title": "Privacy",
      "description": "What data USDC Directory collects when you browse, list a business or agent, or use the API.",
      "path": "/privacy"
    }),
  component: Privacy,
});
