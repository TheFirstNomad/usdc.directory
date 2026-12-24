import { createFileRoute } from "@tanstack/react-router";

import { handle } from "@/lib/backend/submit-ai-agent";

// Server endpoint /api/submit-ai-agent (runs on the server only).
export const Route = createFileRoute("/api/submit-ai-agent")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
});
