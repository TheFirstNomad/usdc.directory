import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/boost-listing";

// Server endpoint /api/boost-listing (runs on the server only).
export const Route = createFileRoute("/api/boost-listing")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
