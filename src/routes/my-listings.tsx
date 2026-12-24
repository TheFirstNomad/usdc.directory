import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const MyListings = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/MyListings.tsx"));

export const Route = createFileRoute("/my-listings")({
  head: () =>
    seoHead({
      "title": "My Listings",
      "description": "Manage your USDC Directory listings",
      "path": "/my-listings"
    }),
  component: MyListings,
});
