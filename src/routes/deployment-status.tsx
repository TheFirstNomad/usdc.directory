import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage } from "@/lib/route-page";

// The page uses browser-only wallet code: the real page loads in the browser, a stand-in on the server.
const DeploymentStatus = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/DeploymentStatus.tsx"));

export const Route = createFileRoute("/deployment-status")({
  component: DeploymentStatus,
});
