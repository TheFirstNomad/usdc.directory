// Polyfills MUST be the very first import — they patch globals that other deps
// (Coinbase Wallet SDK, etc.) read at module-evaluation time.
import "./polyfills";

import { Suspense, type ReactNode } from "react";
import { HelmetProvider } from "react-helmet-async";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Web3Provider } from "@/components/Web3Provider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ChainProvider } from "@/contexts/ChainContext";
import CanonicalHostBanner from "@/components/CanonicalHostBanner";
import AdminSessionWatcher from "@/components/AdminSessionWatcher";

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="h-8 w-8 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
  </div>
);

/**
 * Everything that only works in a browser (wallet connection, theme, toasts).
 * AppBootstrap loads this module in the browser only, so the wallet libraries never
 * run on the server; the pages (the routes' <Outlet />) render inside it.
 */
const AppProviders = ({ children }: { children?: ReactNode }) => (
  <HelmetProvider>
    <ThemeProvider>
    <Web3Provider>
    <AdminSessionWatcher />
    <ChainProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <CanonicalHostBanner />
        <Suspense fallback={<RouteFallback />}>{children}</Suspense>
      </TooltipProvider>
    </ChainProvider>
    </Web3Provider>
    </ThemeProvider>
  </HelmetProvider>
);

export default AppProviders;
