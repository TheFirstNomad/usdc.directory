import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const Index = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/Index.tsx"));

export const Route = createFileRoute("/")({
  head: () =>
    seoHead({
      "path": "/"
    }),
  component: Index,
});
