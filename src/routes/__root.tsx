import { lazy, useEffect, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import ErrorBoundary from "@/components/ErrorBoundary";
import AppBootstrap from "@/components/AppBootstrap";
import StaticSummary from "@/components/StaticSummary";
import type { MerchantMeta } from "@/lib/merchant-meta";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { ServerPage } from "@/lib/route-page";

const BRAND_V = "20261005";
const SITE_TITLE = "USDC Directory: Global Merchants and AI Agents Accepting USDC";
const SITE_DESCRIPTION =
  "The #1 directory of merchants, B2B services, and AI agents accepting USDC worldwide. List your business for 3 USDC. Independent, not affiliated with Circle.";
const SOCIAL_DESCRIPTION =
  "The #1 directory of merchants, B2B services, and AI agents accepting USDC worldwide.";
const BRAND_IMAGE = `https://usdc.directory/usdc-logo.png?v=${BRAND_V}`;

const NotFound = import.meta.env.SSR ? ServerPage : lazy(() => import("@/pages/NotFound.tsx"));

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Site-wide defaults (the former index.html). Routes override title, description,
  // canonical and social tags through src/lib/seo-head.ts.
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { name: "google-site-verification", content: "X5ZmCQkEVjdzAeiSi-HDz5ZBd_SJpBS7o2paPkwWvvE" },
      { name: "referrer", content: "strict-origin-when-cross-origin" },
      { title: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      { name: "author", content: "USDC Directory" },
      { property: "og:type", content: "website" },
      { property: "og:title", content: SITE_TITLE },
      { property: "og:description", content: SOCIAL_DESCRIPTION },
      { property: "og:url", content: "https://usdc.directory" },
      { property: "og:site_name", content: "USDC Directory" },
      { property: "og:image", content: BRAND_IMAGE },
      { property: "og:image:width", content: "512" },
      { property: "og:image:height", content: "512" },
      { property: "og:image:alt", content: "USDC Directory logo" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:site", content: "@usdcdirectory" },
      { name: "twitter:title", content: "USDC Directory: Merchants Accepting USDC" },
      { name: "twitter:description", content: SOCIAL_DESCRIPTION },
      { name: "twitter:image", content: BRAND_IMAGE },
      // Base App Verification - Required for base.dev
      { name: "base:app_id", content: "69cc4f8797b57b22030486b7" },
      { name: "apple-mobile-web-app-title", content: "USDC Directory" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "theme-color", content: "#2775CA" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap",
      },
      { rel: "icon", type: "image/x-icon", href: `/favicon.ico?v=${BRAND_V}`, sizes: "48x48 32x32 16x16" },
      { rel: "shortcut icon", type: "image/x-icon", href: `/favicon.ico?v=${BRAND_V}` },
      { rel: "icon", type: "image/svg+xml", href: `/favicon.svg?v=${BRAND_V}` },
      { rel: "icon", type: "image/png", sizes: "192x192", href: `/icon-192.png?v=${BRAND_V}` },
      { rel: "apple-touch-icon", sizes: "180x180", href: `/apple-touch-icon.png?v=${BRAND_V}` },
      { rel: "manifest", href: `/manifest.webmanifest?v=${BRAND_V}` },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <div id="root">{children}</div>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const merchant = useRouterState({
    select: (s) => (s.matches.find((m) => m.routeId === "/merchant/$id")?.loaderData ?? null) as MerchantMeta | null,
  });
  // The wallet, theme and toast providers live in src/AppProviders.tsx. AppBootstrap loads
  // them in the browser only and shows the recovery screen if they fail to start.
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <AppBootstrap shellExtra={<StaticSummary pathname={pathname} merchant={merchant} />}>
          <Outlet />
        </AppBootstrap>
      </ErrorBoundary>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-6 py-12">
      <section className="w-full max-w-md text-center" role="alert" aria-live="assertive">
        <img src="/Circle_USDC_Logo.svg" alt="USDC" className="mx-auto mb-6 h-14 w-14" />
        <h1 className="text-2xl font-bold">This page didn't load</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Something went wrong while opening this page. Your information and payments have not been
          changed.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-md border border-border px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Go home
          </a>
        </div>
      </section>
    </main>
  );
}
