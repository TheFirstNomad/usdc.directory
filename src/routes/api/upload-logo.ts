import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/upload-logo";

// Server endpoint /api/upload-logo (runs on the server only).
export const Route = createFileRoute("/api/upload-logo")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
