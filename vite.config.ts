// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { loadEnv } from "vite";

// Public (safe-to-ship) backend address and publishable key. Used when the
// build environment has no .env, so published builds always reach the real DB.
const PROJECT_REF = "ddhytszijvfejnymrwgd";
const FALLBACK_URL = `https://${PROJECT_REF}.supabase.co`;
const FALLBACK_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRkaHl0c3ppanZmZWpueW1yd2dkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM0MTEwNjAsImV4cCI6MjA4ODk4NzA2MH0.P6qgW1Zx75tJs4BxnE82sGoxdSOhsJMNANGSj9dfgtw";

// Public Reown/WalletConnect project id (a public identifier, like the backend key above).
// Kept here instead of in app source so published builds keep working without extra
// environment setup; set VITE_WALLET_CONNECT_PROJECT_ID to use a different project.
const DEFAULT_WALLET_CONNECT_PROJECT_ID = "3592c16759a9b6907bc4eb5afd455b15";

const env: Record<string, string | undefined> = {
  ...loadEnv(process.env["NODE_ENV"] === "production" ? "production" : "development", process.cwd(), "VITE_"),
  ...process.env,
};
const url = env["VITE_SUPABASE_URL"] || FALLBACK_URL;
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"] || FALLBACK_KEY;
if (!url.includes(PROJECT_REF)) {
  throw new Error(`[build] Backend URL must point at project ${PROJECT_REF}, got ${url}`);
}
const walletConnectProjectId =
  String(env["VITE_WALLET_CONNECT_PROJECT_ID"] ?? "").trim() || DEFAULT_WALLET_CONNECT_PROJECT_ID;

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    server: {
      hmr: {
        overlay: false,
      },
    },
    define: {
      global: "globalThis",
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(url),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key),
      "import.meta.env.VITE_SUPABASE_PROJECT_ID": JSON.stringify(env["VITE_SUPABASE_PROJECT_ID"] || PROJECT_REF),
      "import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID": JSON.stringify(walletConnectProjectId),
    },
  },
});
