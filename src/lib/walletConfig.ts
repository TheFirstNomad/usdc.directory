/**
 * Reown/WalletConnect project id. The build supplies it (vite.config.ts defines
 * VITE_WALLET_CONNECT_PROJECT_ID, defaulting to the site's public project id), so
 * no id is hardcoded in app source. If it is ever empty, a banner says so.
 */
const raw = (import.meta.env.VITE_WALLET_CONNECT_PROJECT_ID as string | undefined)?.trim();

export const WALLET_PROJECT_ID_MISSING = !raw;
export const WALLET_PROJECT_ID: string = raw || "missing-project-id";

if (WALLET_PROJECT_ID_MISSING) {
  console.error(
    "[usdc.directory] VITE_WALLET_CONNECT_PROJECT_ID is empty. Wallet connection is not configured.",
  );
}
