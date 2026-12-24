import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/admin-payments";

// Server endpoint /api/admin-payments (runs on the server only).
export const Route = createFileRoute("/api/admin-payments")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
});
