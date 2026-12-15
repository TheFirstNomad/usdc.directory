/** The one origin this site announces to wallets, search engines and scanners. */
export const CANONICAL_ORIGIN = "https://usdc.directory";

/** Hosts that serve the production site. Everything else gets a warning banner. */
export const CANONICAL_HOSTS = ["usdc.directory", "www.usdc.directory"] as const;

export function isCanonicalHost(hostname: string): boolean {
  return (CANONICAL_HOSTS as readonly string[]).includes(hostname.toLowerCase());
}

/** Local development hosts are not worth a warning banner. */
export function isLocalDevHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}
