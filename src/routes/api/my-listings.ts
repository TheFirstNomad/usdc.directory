import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/my-listings";

// Server endpoint /api/my-listings (runs on the server only).
export const Route = createFileRoute("/api/my-listings")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
