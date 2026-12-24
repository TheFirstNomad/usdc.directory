import { lazy } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { ServerPage, ServerWrapper } from "@/lib/route-page";

// The guard and the page use browser-only wallet code: the real ones load in the browser,
// stand-ins on the server (which never renders admin content).
const AdminGuard = import.meta.env.SSR ? ServerWrapper : lazy(() => import("@/components/AdminGuard"));
const AdminListings = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/AdminListings.tsx"));

export const Route = createFileRoute("/admin/listings")({
  component: () => (
    <AdminGuard>
      <AdminListings />
    </AdminGuard>
  ),
});
