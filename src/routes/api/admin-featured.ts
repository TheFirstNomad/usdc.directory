import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/admin-featured";

// Server endpoint /api/admin-featured (runs on the server only).
export const Route = createFileRoute("/api/admin-featured")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
