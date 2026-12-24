import { createFileRoute, redirect } from "@tanstack/react-router";

// Swap temporarily disabled — will return powered by Circle App Kit
export const Route = createFileRoute("/swap")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
