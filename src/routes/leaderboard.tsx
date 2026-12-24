import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Leaderboard = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Leaderboard.tsx"));

export const Route = createFileRoute("/leaderboard")({
  head: () =>
    seoHead({
      "title": "USDC Score Leaderboard",
      "description": "Top-ranked USDC merchants by integration score. See which businesses lead the USDC economy.",
      "path": "/leaderboard"
    }),
  component: Leaderboard,
});
