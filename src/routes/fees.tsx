import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Fees = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Fees.tsx"));

export const Route = createFileRoute("/fees")({
  head: () =>
    seoHead({
      "title": "Fees and payments",
      "description": "What listing fees on USDC Directory cost, what they pay for, and the wallet addresses that receive them.",
      "path": "/fees"
    }),
  component: Fees,
});
