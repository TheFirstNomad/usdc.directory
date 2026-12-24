import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/admin-listings";

// Server endpoint /api/admin-listings (runs on the server only).
export const Route = createFileRoute("/api/admin-listings")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
});
