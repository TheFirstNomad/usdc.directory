import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const MapView = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/MapView.tsx"));

export const Route = createFileRoute("/map")({
  head: () =>
    seoHead({
      "title": "World Map: USDC Merchants Worldwide",
      "description": "Explore USDC-accepting merchants across every region on our interactive world map.",
      "path": "/map"
    }),
  component: MapView,
});
