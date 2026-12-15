import type { Plugin } from "vite";

/**
 * Content Security Policy for usdc.directory.
 *
 *  - Production builds (`vite build`) get a strict policy: scripts only from this
 *    site, no inline or eval scripts, and network access only to the hosts the
 *    app actually uses.
 *  - Development, the Lovable preview and `vite build --mode development` keep a
 *    permissive policy, because the dev server injects inline scripts and the
 *    preview tooling loads scripts from Lovable hosts.
 *
 * The policy is injected into index.html at build time (see cspPlugin), so there is
 * a single source of truth and the template stays free of hand-edited CSP text.
 */

export interface CspOptions {
  /** Backend project URL, e.g. https://abc.supabase.co */
  supabaseUrl: string;
}

/** WalletConnect / Reown / AppKit services used for wallet connection. */
export const WALLET_SERVICE_HOSTS = [
  "https://*.walletconnect.com",
  "https://*.walletconnect.org",
  "wss://*.walletconnect.com",
  "wss://*.walletconnect.org",
  "https://*.reown.com",
  "wss://*.reown.com",
  "https://*.walletconnect.network",
  "https://*.web3modal.org",
  "https://*.web3modal.com",
] as const;

/** Coinbase Wallet SDK (bundled by AppKit's wagmi adapter). */
export const COINBASE_WALLET_HOSTS = ["https://*.coinbase.com", "wss://www.walletlink.org"] as const;

/**
 * Public RPC endpoints of the chains the site pays on (Arc, Base, Ethereum, Arbitrum,
 * Optimism, Polygon, Avalanche, BNB Chain, Linea). Taken from the hostnames found in the
 * production bundle; wallet-connection RPC traffic goes through rpc.walletconnect.org above.
 */
export const RPC_HOSTS = [
  "https://rpc.mainnet.arc.io",
  "https://mainnet.base.org",
  "https://ethereum.reth.rs",
  "https://arb1.arbitrum.io",
  "https://mainnet.optimism.io",
  "https://polygon-rpc.com",
  "https://api.avax.network",
  "https://bsc-dataseed.binance.org",
  "https://rpc.linea.build",
] as const;

/**
 * Other third-party APIs the pages call from the browser.
 *  - api.coingecko.com: live USDC supply on the home page ticker.
 */
export const API_HOSTS = ["https://api.coingecko.com"] as const;

/** Frames the wallet connection flow opens. */
export const FRAME_HOSTS = [
  "https://*.walletconnect.com",
  "https://*.walletconnect.org",
  "https://*.reown.com",
  "https://keys.coinbase.com",
] as const;

function origins(url: string): string[] {
  try {
    const u = new URL(url);
    return [u.origin, `wss://${u.host}`];
  } catch {
    return [];
  }
}

/** Strict policy used for production builds. */
export function productionCsp({ supabaseUrl }: CspOptions): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "object-src": ["'none'"],
    "script-src": ["'self'"],
    // Wallet UI components and UI libraries set inline styles; scripts stay strict.
    "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
    "font-src": ["'self'", "data:", "https://fonts.gstatic.com", "https://fonts.googleapis.com", "https://fonts.reown.com"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "data:", "blob:", "https:"],
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["'self'", "blob:", ...FRAME_HOSTS],
    "connect-src": ["'self'", ...origins(supabaseUrl), ...WALLET_SERVICE_HOSTS, ...COINBASE_WALLET_HOSTS, ...RPC_HOSTS, ...API_HOSTS],
    "manifest-src": ["'self'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ") + ";";
}

/** Permissive policy for development and the Lovable preview only. */
export const DEV_CSP =
  "default-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none'; " +
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://cdn.gpteng.co https://*.lovable.dev https://*.lovable.app https://*.lovableproject.com https://static.cloudflareinsights.com; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com https://fonts.reown.com; " +
  "img-src 'self' data: blob: https:; media-src 'self' data: blob: https:; worker-src 'self' blob:; " +
  "frame-src 'self' blob: https://*.walletconnect.com https://*.walletconnect.org https://*.reown.com; " +
  "connect-src 'self' https: wss: data: blob:; manifest-src 'self';";

export function cspForMode(mode: string, opts: CspOptions): string {
  return mode === "production" ? productionCsp(opts) : DEV_CSP;
}

/** Injects the right CSP meta tag into index.html. */
export function cspPlugin(mode: string, opts: CspOptions): Plugin {
  return {
    name: "usdc-directory-csp",
    transformIndexHtml() {
      return [
        {
          tag: "meta",
          attrs: { "http-equiv": "Content-Security-Policy", content: cspForMode(mode, opts) },
          injectTo: "head-prepend",
        },
      ];
    },
  };
}
