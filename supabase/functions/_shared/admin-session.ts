// Admin session tokens: base64url(JSON{sid,addr,exp}).hex(HMAC-SHA256), valid only
// while their id is in public.admin_sessions, so signing out cancels them at once.
// Issued once after a verified wallet signature so admin pages don't need a
// new MetaMask signature for every request.

export const ADMIN_SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const enc = new TextEncoder();

function b64urlEncode(s: string): string {
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function b64urlDecode(s: string): string {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  return atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Array.from(sig).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Domain-separates these passes: retired copies of the admin functions sign the bare
// payload and have no sign-out check, so they must never accept a pass issued here.
const SIGNING_CONTEXT = "admin-session-v2:";

const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Signs a pass. It is only accepted once its id is stored (see issueAdminSession). */
export async function createAdminSessionToken(
  secret: string, addr: string, now = Date.now(), ttlMs = ADMIN_SESSION_TTL_MS,
): Promise<{ id: string; token: string; expiresAt: number }> {
  const id = crypto.randomUUID();
  const expiresAt = now + ttlMs;
  const payload = b64urlEncode(JSON.stringify({ sid: id, addr: addr.toLowerCase(), exp: expiresAt }));
  const sig = await hmacHex(secret, SIGNING_CONTEXT + payload);
  return { id, token: `${payload}.${sig}`, expiresAt };
}

/**
 * Returns the session id if the token is authentic, unexpired and issued to
 * `expectedAddr`, else null. This alone does NOT mean the pass is still active:
 * use verifyAdminSession, which also checks that it was not signed out.
 */
export async function readAdminSessionToken(
  secret: string, token: string, expectedAddr: string, now = Date.now(),
): Promise<string | null> {
  if (!secret || !token || typeof token !== "string" || token.length > 1024) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const payload = parts[0] ?? "";
  const sig = parts[1] ?? "";
  const expected = await hmacHex(secret, SIGNING_CONTEXT + payload);
  if (!safeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(b64urlDecode(payload));
    if (typeof data?.addr !== "string" || typeof data?.exp !== "number") return null;
    if (typeof data?.sid !== "string" || !SESSION_ID_RE.test(data.sid)) return null;
    if (data.addr !== expectedAddr.toLowerCase()) return null;
    if (data.exp <= now) return null;
    return data.sid;
  } catch {
    return null;
  }
}

// ── Active passes (public.admin_sessions) ───────────────────────────────────
// Minimal structural type for the database client (avoids importing it here).
// deno-lint-ignore no-explicit-any
type Sb = { from: (table: string) => any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Creates a pass and records it as active. Throws if it cannot be recorded. */
export async function issueAdminSession(
  sb: Sb, secret: string, addr: string,
): Promise<{ token: string; expiresAt: number }> {
  const { id, token, expiresAt } = await createAdminSessionToken(secret, addr);
  await sb.from("admin_sessions").delete().lt("expires_at", new Date().toISOString());
  const { error } = await sb.from("admin_sessions").insert({
    id, admin_address: addr.toLowerCase(), expires_at: new Date(expiresAt).toISOString(),
  });
  if (error) throw new Error(`Could not record admin session: ${error.message}`);
  return { token, expiresAt };
}

/** True only for an authentic, unexpired pass that has not been signed out. Fails closed. */
export async function verifyAdminSession(
  sb: Sb, secret: string, token: string, expectedAddr: string,
): Promise<boolean> {
  const id = await readAdminSessionToken(secret, token, expectedAddr);
  if (!id) return false;
  const { data, error } = await sb.from("admin_sessions").select("id")
    .eq("id", id).eq("admin_address", expectedAddr.toLowerCase()).maybeSingle();
  if (error) {
    console.error("Admin session lookup failed:", error.message);
    return false;
  }
  return !!data;
}

/** Signs the wallet out everywhere: every pass issued to it stops working at once. */
export async function revokeAdminSessions(sb: Sb, addr: string): Promise<void> {
  const { error } = await sb.from("admin_sessions").delete().eq("admin_address", addr.toLowerCase());
  if (error) throw new Error(`Could not revoke admin sessions: ${error.message}`);
}
