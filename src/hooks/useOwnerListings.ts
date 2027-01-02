import { useCallback, useEffect, useRef, useState } from "react";
import { useAppKitAccount } from "@reown/appkit/react";
import { useSignMessage } from "wagmi";
import { buildOwnerMessage, EVM_ADDRESS_RE, OWNER_SESSION_MAX_AGE_MS } from "@/lib/ownerSession";

export interface OwnedListing {
  id: string;
  name: string;
  description: string;
  logo_url: string | null;
  logo_emoji: string | null;
  categories: string[];
  boosted_until: string | null;
  featured?: boolean | null;
}

type Status = "idle" | "signing" | "loading" | "ready" | "error" | "unsupported";

const KEY = (address: string) => `usdcdir:owner-session:${address.toLowerCase()}`;

export interface OwnerProof { message: string; signature: string }
interface Cached extends OwnerProof { issuedAt: number }

function readCache(address: string): Cached | null {
  try {
    const raw = sessionStorage.getItem(KEY(address));
    if (!raw) return null;
    const c = JSON.parse(raw) as Cached;
    if (!c?.message || !c?.signature || Date.now() - c.issuedAt > OWNER_SESSION_MAX_AGE_MS - 5 * 60 * 1000) return null;
    return c;
  } catch {
    return null;
  }
}

/**
 * Listings owned by the connected wallet. The wallet signs one plain-text message (valid for an hour,
 * kept for this browser tab only); nothing is sent on-chain. `load()` uses the saved signature when it
 * has one and asks the wallet to sign otherwise.
 */
export function useOwnerListings() {
  const { address, isConnected } = useAppKitAccount();
  const { signMessageAsync } = useSignMessage();
  const [status, setStatus] = useState<Status>("idle");
  const [listings, setListings] = useState<OwnedListing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const isEvm = !!address && EVM_ADDRESS_RE.test(address);

  const request = useCallback(async (addr: string, c: OwnerProof) => {
    const res = await fetch("/api/my-listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: addr, message: c.message, signature: c.signature }),
    });
    const data = (await res.json().catch(() => ({}))) as { listings?: OwnedListing[]; error?: string };
    return { ok: res.ok, status: res.status, data };
  }, []);

  /** The saved signature for the connected wallet, or a new one (opens the wallet). Sends no funds. */
  const getOwnerProof = useCallback(async (): Promise<OwnerProof> => {
    if (!address) throw new Error("Connect your wallet first");
    const saved = readCache(address);
    if (saved) return saved;
    const message = buildOwnerMessage(address, new Date().toISOString());
    const signature = await signMessageAsync({ message });
    const cached: Cached = { message, signature, issuedAt: Date.now() };
    sessionStorage.setItem(KEY(address), JSON.stringify(cached));
    return cached;
  }, [address, signMessageAsync]);

  /** Drops the saved signature after the server refused it, so the next action signs again. */
  const forgetOwnerProof = useCallback(() => {
    if (address) sessionStorage.removeItem(KEY(address));
  }, [address]);

  const load = useCallback(async (opts: { interactive: boolean } = { interactive: true }): Promise<OwnedListing[] | null> => {
    if (!address || !isConnected) return null;
    if (!EVM_ADDRESS_RE.test(address)) { setStatus("unsupported"); return null; }
    if (busy.current) return null;
    busy.current = true;
    setError(null);
    try {
      if (!readCache(address)) {
        if (!opts.interactive) { setStatus("idle"); return null; }
        setStatus("signing");
      }
      const proof = await getOwnerProof();
      setStatus("loading");
      let r = await request(address, proof);
      if (r.status === 401 && opts.interactive) {
        // The saved signature expired: sign once more.
        forgetOwnerProof();
        setStatus("signing");
        const renewed = await getOwnerProof();
        setStatus("loading");
        r = await request(address, renewed);
      }
      if (!r.ok) throw new Error(r.data.error ?? `Request failed (${r.status})`);
      const items = r.data.listings ?? [];
      setListings(items);
      setStatus("ready");
      return items;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not load your listings";
      setError(/reject|denied|cancel/i.test(msg) ? "You did not sign the message, so your listings cannot be shown." : msg);
      setStatus("error");
      return null;
    } finally {
      busy.current = false;
    }
  }, [address, isConnected, request, getOwnerProof, forgetOwnerProof]);

  // Use a saved signature automatically; never pop up a wallet prompt on its own.
  useEffect(() => {
    setListings([]);
    setError(null);
    if (!address || !isConnected) { setStatus("idle"); return; }
    if (!EVM_ADDRESS_RE.test(address)) { setStatus("unsupported"); return; }
    setStatus("idle");
    void load({ interactive: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, isConnected]);

  return { address, isConnected, isEvm, status, listings, error, load, setListings, getOwnerProof, forgetOwnerProof };
}
