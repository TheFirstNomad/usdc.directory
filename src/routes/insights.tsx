import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Insights = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Insights.tsx"));

export const Route = createFileRoute("/insights")({
  head: () =>
    seoHead({
      "title": "USDC Ecosystem Insights",
      "description": "Explore the USDC ecosystem: merchant distribution, category breakdown, regional coverage, and Circle Alliance statistics.",
      "path": "/insights"
    }),
  component: Insights,
});
