/**
 * Admin authentication via cryptographic wallet signature.
 *
 * The owner wallet signs ONE fresh timestamped message per session. The
 * `admin-session` backend function verifies it (owner wallet, fresh, never
 * used before) and returns a short-lived signed admin pass. All admin
 * requests then send that pass, so MetaMask is not asked again until the
 * pass expires, the wallet changes, or the tab closes. Disconnecting or
 * switching the wallet also cancels the pass on the server.
 */

import { FUNCTIONS_BASE } from "@/lib/functionsUrl";

/** The owner wallet that controls all admin edge functions. Must match OWNER_WALLET in _shared/admin-auth.ts. */
export const OWNER_WALLET = "0x13FA78ab20762c8F49B58D44DBc177a2Adb94D7c";

const STORAGE_KEY = "usdc-directory-admin-session";
/** A signed-out pass whose cancellation the server has not confirmed yet. */
const PENDING_KEY = "usdc-directory-admin-signout";
/** Refresh slightly before the server-side expiry. */
const EXPIRY_MARGIN_MS = 60_000;

interface StoredSession {
  addr: string;
  token: string;
  expiresAt: number;
}

/** Returns stored admin-pass headers without prompting the wallet, or null. */
export function getStoredAdminHeaders(): Record<string, string> | null {
  const s = readSession(OWNER_WALLET);
  return s ? { "x-admin-session": s.token, "x-admin-address": OWNER_WALLET } : null;
}

/** Plain sign-in text; must match _shared/admin-auth.ts. */
export function buildAdminMessageText(timestamp: number): string {
  return `usdc.directory admin sign-in\nThis is a sign-in only. It does not authorize any transaction or spending.\nTimestamp: ${timestamp}`;
}

export function buildAdminMessage(timestamp: number): string {
  return buildAdminMessageText(timestamp);
}

function readSession(address: string): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    if (s.addr !== address.toLowerCase()) return null;
    if (!s.token || s.expiresAt - EXPIRY_MARGIN_MS <= Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

function sessionHeaders(address: string, token: string): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "x-admin-address": address,
    "x-admin-session": token,
  };
}

/** Increases on every sign-out, so a sign-in still in progress cannot outlive it. */
let signOutCount = 0;

let inflight: { addr: string; promise: Promise<StoredSession> } | null = null;

async function createSession(
  address: string,
  signMessage: (args: any) => Promise<string>,
): Promise<StoredSession> {
  const startedAt = signOutCount;
  const timestamp = Date.now();
  const signature = await signMessage({ message: buildAdminMessage(timestamp) });
  const res = await fetch(`${FUNCTIONS_BASE}/admin-session`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-admin-address": address,
      "x-admin-timestamp": String(timestamp),
      "x-admin-signature": signature,
    },
  });
  if (!res.ok) throw new Error("Admin sign-in failed");
  const data = await res.json();
  const session: StoredSession = {
    addr: address.toLowerCase(),
    token: data.token,
    expiresAt: Number(data.expiresAt),
  };
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    /* storage unavailable — pass stays valid for this request only */
  }
  if (signOutCount !== startedAt) {
    await endAdminSession();
    throw new Error("Wallet disconnected during admin sign-in");
  }
  return session;
}

/**
 * Returns admin auth headers. Reuses the stored admin pass when valid;
 * otherwise asks the wallet to sign once (concurrent callers share the same
 * signature request). With `interactive: false` it never opens the wallet.
 */
export async function getAdminAuthHeaders(
  address: string,
  signMessage: (args: any) => Promise<string>,
  opts: { interactive?: boolean } = {},
): Promise<Record<string, string>> {
  const existing = readSession(address);
  if (existing) return sessionHeaders(address, existing.token);

  if (opts.interactive === false) throw new Error("Admin session required");

  const key = address.toLowerCase();
  if (!inflight || inflight.addr !== key) {
    const promise = createSession(address, signMessage);
    inflight = { addr: key, promise };
    promise.finally(() => {
      if (inflight?.promise === promise) inflight = null;
    }).catch(() => {});
  }
  const session = await inflight.promise;
  return sessionHeaders(address, session.token);
}

/** True while this tab holds an admin pass. */
export function hasAdminSession(): boolean {
  return readSession(OWNER_WALLET) !== null;
}

/** Asks the server to cancel a signed-out pass; kept for the next try if it can't be reached. */
export async function flushAdminSignOut(): Promise<void> {
  try {
    const token = sessionStorage.getItem(PENDING_KEY);
    if (!token) return;
    const res = await fetch(`${FUNCTIONS_BASE}/admin-session`, {
      method: "DELETE",
      headers: { "x-admin-session": token },
      keepalive: true,
    });
    // 401/403: the pass is already expired or cancelled.
    if (!res.ok && res.status !== 401 && res.status !== 403) return;
    if (sessionStorage.getItem(PENDING_KEY) === token) sessionStorage.removeItem(PENDING_KEY);
  } catch {
    /* offline or storage unavailable: retried on the next page load */
  }
}

/** Signs the owner out: forgets the pass here and cancels it on the server. */
export async function endAdminSession(): Promise<void> {
  signOutCount++;
  const session = readSession(OWNER_WALLET);
  if (session) {
    try {
      sessionStorage.setItem(PENDING_KEY, session.token);
    } catch {
      /* ignore */
    }
  }
  clearAdminAuth();
  await flushAdminSignOut();
}

/** Forget the stored admin pass locally (the server already rejected it). */
export function clearAdminAuth() {
  try {
    sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  inflight = null;
}

/** Clears the admin pass if the backend rejected it, so the next action signs once again. */
export function handleAdminResponse(res: Response) {
  if (res.status === 401 || res.status === 403) clearAdminAuth();
}
