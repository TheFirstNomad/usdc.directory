import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { createCspNonce, cspForMode } from "./lib/csp";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// Sends the Content-Security-Policy header on every page. Production pages get a fresh nonce
// per request; the router puts the same nonce on its own startup scripts (see src/router.tsx).
const cspMiddleware = createMiddleware().server(async ({ next }) => {
  const mode = import.meta.env.MODE;
  const nonce = mode === "production" ? createCspNonce() : undefined;
  const result = await next(nonce ? { context: { nonce } } : undefined);
  const response = result instanceof Response ? result : result.response;
  if ((response.headers.get("content-type") ?? "").includes("text/html")) {
    try {
      response.headers.set(
        "Content-Security-Policy",
        cspForMode(mode, { supabaseUrl: import.meta.env.VITE_SUPABASE_URL, nonce }),
      );
    } catch (error) {
      console.error("[csp] could not set the policy header", error);
    }
  }
  return result;
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, csrfMiddleware, cspMiddleware],
}));
