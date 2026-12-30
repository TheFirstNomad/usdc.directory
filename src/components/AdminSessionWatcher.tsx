import { useEffect, useRef } from "react";
import { useAppKitAccount } from "@reown/appkit/react";
import { OWNER_WALLET, endAdminSession, flushAdminSignOut, hasAdminSession } from "@/lib/adminAuth";

/** After a page load the wallet needs a moment to reconnect before "disconnected" can be trusted. */
const RECONNECT_GRACE_MS = 10_000;

/**
 * Signs the owner out of admin (also on the server) when the owner wallet
 * disconnects or switches. Mounted on every page, because the wallet can be
 * disconnected anywhere on the site, not only on /admin/*.
 */
const AdminSessionWatcher = () => {
  const { address, isConnected } = useAppKitAccount();
  const wasOwner = useRef(false);
  const isOwner = isConnected && address?.toLowerCase() === OWNER_WALLET.toLowerCase();

  useEffect(() => {
    void flushAdminSignOut();
  }, []);

  useEffect(() => {
    if (isOwner) {
      wasOwner.current = true;
      return;
    }
    if (wasOwner.current || (isConnected && address)) {
      wasOwner.current = false;
      void endAdminSession();
      return;
    }
    const t = setTimeout(() => {
      if (hasAdminSession()) void endAdminSession();
    }, RECONNECT_GRACE_MS);
    return () => clearTimeout(t);
  }, [isOwner, isConnected, address]);

  return null;
};

export default AdminSessionWatcher;
