import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { seoHead } from "@/lib/seo-head";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const About = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/About.tsx"));

export const Route = createFileRoute("/about")({
  head: () =>
    seoHead({
      "title": "About USDC",
      "description": "Learn about USDC, the world's leading regulated digital dollar, backed 1:1 by cash and U.S. Treasuries, issued by Circle.",
      "path": "/about",
      "jsonLd": {
        "@context": "https://schema.org",
        "@type": "AboutPage",
        "name": "About USDC",
        "url": "https://usdc.directory/about",
        "description": "Learn about USDC — the world's leading regulated digital dollar."
      }
    }),
  component: About,
});
