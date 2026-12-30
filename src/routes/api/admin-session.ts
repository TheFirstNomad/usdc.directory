import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/admin-session";

// Server endpoint /api/admin-session (runs on the server only).
export const Route = createFileRoute("/api/admin-session")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
});
