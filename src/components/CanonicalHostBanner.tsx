import { CANONICAL_ORIGIN, isCanonicalHost, isLocalDevHost } from "@/lib/canonical";
import { WALLET_PROJECT_ID_MISSING } from "@/lib/walletConfig";

/**
 * Warns when the site is opened on a host other than usdc.directory (a preview
 * or mirror), and when wallet connection is not configured. Wallets and
 * scanners only trust the canonical host.
 */
const CanonicalHostBanner = () => {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const offCanonical = !!host && !isCanonicalHost(host) && !(import.meta.env.DEV && isLocalDevHost(host));

  if (!offCanonical && !WALLET_PROJECT_ID_MISSING) return null;

  return (
    <div
      role="alert"
      className="w-full bg-amber-500/15 border-b border-amber-500/40 px-4 py-2 text-center text-xs text-foreground"
    >
      {offCanonical && (
        <p>
          You are on <strong>{host}</strong>, not the official site. Wallet connection and payments only work on{" "}
          <a href={CANONICAL_ORIGIN} className="underline font-semibold">usdc.directory</a>.
        </p>
      )}
      {WALLET_PROJECT_ID_MISSING && (
        <p>Wallet connection is not configured on this build (missing VITE_WALLET_CONNECT_PROJECT_ID).</p>
      )}
    </div>
  );
};

export default CanonicalHostBanner;
