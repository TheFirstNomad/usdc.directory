import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";
import { fetchMerchantMeta, merchantHead } from "@/lib/merchant-meta";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const MerchantDetail = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/MerchantDetail.tsx"));

export const Route = createFileRoute("/merchant/$id")({
  // Gives search engines and link previews the listing's own title and description.
  loader: ({ params }) => fetchMerchantMeta(params.id),
  head: ({ loaderData, params }) => merchantHead(params.id, loaderData),
  component: MerchantDetail,
});
