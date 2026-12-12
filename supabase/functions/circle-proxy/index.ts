/**
 * circle-proxy – Forwards requests to https://api.circle.com on behalf of
 * the browser, bypassing CORS restrictions the Circle API imposes on
 * custom domains.
 *
 * Hardened:
 *  - owner only: a valid admin pass is required, so the ARC_KIT_KEY can
 *    never be used by the public;
 *  - the path is locked to /v1/stablecoinKits/*.
 */

import { validateCirclePath, ALLOWED_METHODS } from "../_shared/proxy-path.ts";
import { verifyAdminSessionToken } from "../_shared/admin-session.ts";

const OWNER = "0x13fa78ab20762c8f49b58d44dbc177a2adb94d7c";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-admin-session, x-admin-address",
};

const CIRCLE_BASE = "https://api.circle.com";

const unauthorized = () =>
  new Response(JSON.stringify({ error: "Unauthorized" }), {
    status: 401,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // Owner only: the request must carry a valid admin pass (issued by
  // admin-session after one owner-wallet signature). The app's public token is
  // not enough, because anyone can copy it out of the website.
  const pass = req.headers.get("x-admin-session") ?? "";
  const isOwner = pass
    ? await verifyAdminSessionToken(Deno.env.get("ADMIN_SESSION_SECRET") ?? "", pass, OWNER)
    : false;
  if (!isOwner) {
    console.warn("[circle-proxy] rejected caller: no valid admin pass");
    return unauthorized();
  }

  try {
    const kitKey = Deno.env.get("ARC_KIT_KEY");
    if (!kitKey) {
      return new Response(
        JSON.stringify({ error: "ARC_KIT_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const payload = await req.json();
    const { method: rawMethod = "POST", path, body } = payload as {
      method?: string;
      path: string;
      body?: unknown;
    };
    const method = String(rawMethod).toUpperCase();

    // The path is normalised and locked to /v1/stablecoinKits/*; ".." and
    // encoded dots/slashes are rejected so the key can never reach other APIs.
    const safePath = validateCirclePath(path);
    if (!safePath) {
      return new Response(
        JSON.stringify({ error: "Only /v1/stablecoinKits/* endpoints are allowed" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    if (!ALLOWED_METHODS.has(method)) {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const targetUrl = `${CIRCLE_BASE}${safePath}`;

    // Caller-supplied headers are never forwarded, so Authorization cannot be overridden.
    const fetchInit: RequestInit = {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${kitKey}`,
      },
    };
    if (method !== "GET" && body !== undefined) {
      fetchInit.body = JSON.stringify(body);
    }

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 15_000);
    fetchInit.signal = ac.signal;

    const upstream = await fetch(targetUrl, fetchInit);
    clearTimeout(timer);
    const responseBody = await upstream.text();

    return new Response(responseBody, {
      status: upstream.status,
      headers: {
        ...corsHeaders,
        "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
      },
    });
  } catch (err) {
    console.error("[circle-proxy] Error:", err);
    return new Response(
      JSON.stringify({ error: "Upstream request failed" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
