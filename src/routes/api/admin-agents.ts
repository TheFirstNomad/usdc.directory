import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/admin-agents";

// Server endpoint /api/admin-agents (runs on the server only).
export const Route = createFileRoute("/api/admin-agents")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
    },
  },
});
