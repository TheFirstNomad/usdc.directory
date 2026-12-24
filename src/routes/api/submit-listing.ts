import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/submit-listing";

// Server endpoint /api/submit-listing (runs on the server only).
export const Route = createFileRoute("/api/submit-listing")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
