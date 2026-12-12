/**
 * Circle Arc App Kit integration
 *
 * Handles:
 * - kit.send()   – listing payments (Base + Arc mainnet)
 * - kit.swap()   – token swaps (Base + Arc mainnet)
 *
 * All execution goes through Circle App Kit. The Uniswap V3 Quoter is still
 * used separately for Base mainnet price display (read-only).
 */

import { createViemAdapterFromProvider } from "@circle-fin/adapter-viem-v2";
import type { AppKit } from "@circle-fin/app-kit";
import { getStoredAdminHeaders } from "@/lib/adminAuth";

// ── Kit Key (from env only — never hardcoded) ────────────────────────
export const ARC_KIT_KEY: string = import.meta.env.VITE_ARC_KIT_KEY ?? "";

if (!ARC_KIT_KEY || !ARC_KIT_KEY.startsWith("KIT_KEY:")) {
  // Log clearly — does not blank the page since this is non-fatal for
  // users who don't use the swap/pay features. Swap/pay calls will
  // throw at runtime with a clear message if the key is absent.
  console.error(
    "[usdc.directory] VITE_ARC_KIT_KEY is missing or invalid.\n" +
    "Set it in Lovable project settings → Environment Variables.\n" +
    "Swap and listing-payment features will not work until it is set."
  );
}

// ── Treasury wallet for listing payments ─────────────────────────────
export const TREASURY_ADDRESS: `0x${string}` =
  "0x13FA78ab20762c8F49B58D44DBc177a2Adb94D7c";

// ── Chain helpers ────────────────────────────────────────────────────
export type PaymentChainId = 8453 | 5042;

/** Map numeric chain ID to the exact string literal the Circle SDK expects. */
function chainString(chainId: PaymentChainId): string {
  return chainId === 8453 ? "Base" : "Arc";
}

/** Human-readable chain label. */
export function getChainLabel(chainId: PaymentChainId): string {
  return chainId === 8453 ? "Base Mainnet" : "Arc Mainnet";
}

/** Block explorer URL for a given transaction. */
export function getExplorerUrl(chainId: PaymentChainId, txHash: string): string {
  return chainId === 8453
    ? `https://basescan.org/tx/${txHash}`
    : `https://explorer.arc.io/tx/${txHash}`;
}

/** Block explorer name. */
export function getExplorerName(chainId: PaymentChainId): string {
  return chainId === 8453 ? "BaseScan" : "Arc Explorer";
}

// ── Tx hash extraction helper ───────────────────────────────────────
/**
 * Robustly extracts a transaction hash string from a Circle SDK result object.
 * The SDK may return the hash under `txHash`, `transactionHash`, or as a raw string.
 */
function extractTxHash(result: unknown): string {
  if (result && typeof result === "object") {
    const r = result as Record<string, unknown>;
    if (typeof r.txHash === "string" && r.txHash) return r.txHash;
    if (typeof r.transactionHash === "string" && r.transactionHash) return r.transactionHash;
  }
  return String(result);
}

// ── Arc Mainnet chain switch helper ────────────────────────────────
const ARC_MAINNET_HEX = "0x13b2"; // 5042

const ARC_MAINNET_PARAMS = {
  chainId: ARC_MAINNET_HEX,
  chainName: "Arc",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: ["https://rpc.mainnet.arc.io"],
  blockExplorerUrls: ["https://explorer.arc.io"],
};

/**
 * Attempt to switch the connected wallet to Arc Mainnet, adding the network
 * if the wallet does not know it yet. Non-blocking: never throws.
 */
export async function ensureArcChain(passedProvider?: unknown): Promise<void> {
  const provider = (passedProvider as { request?: (a: { method: string; params?: unknown[] }) => Promise<unknown> })
    || (window as unknown as { ethereum?: { request: (a: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
  
  if (!provider || typeof provider.request !== "function") return;

  try {
    const current = (await provider.request({ method: "eth_chainId" })) as string;
    if (current?.toLowerCase() === ARC_MAINNET_HEX) {
      console.debug("[arcAppKit] ensureArcChain → already on Arc");
      return;
    }

    try {
      await provider.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: ARC_MAINNET_HEX }],
      });
    } catch (switchErr: unknown) {
      // 4902 = unrecognised chain — offer to add it
      await provider.request({
        method: "wallet_addEthereumChain",
        params: [ARC_MAINNET_PARAMS],
      });
    }
    console.debug("[arcAppKit] ensureArcChain → switched");
  } catch (err: unknown) {
    console.warn("[arcAppKit] ensureArcChain soft-failed (continuing):", err);
  }
}

// ── Create Viem Adapter from browser wallet ─────────────────────────
/**
 * Creates a Circle-compatible Viem adapter from an EIP-1193 provider.
 */
export async function createViemAdapterFromWallet(passedProvider?: unknown) {
  const provider = (passedProvider as Record<string, unknown>) || (window as unknown as Record<string, unknown>).ethereum;

  console.debug("[arcAppKit] createViemAdapter", {
    hasPassed: !!passedProvider,
    hasFallback: !!(window as unknown as Record<string, unknown>).ethereum,
    hasRequest: !!(provider && typeof (provider as Record<string, unknown>).request === "function"),
  });

  if (!provider || typeof (provider as Record<string, unknown>).request !== "function") {
    throw new Error(
      "Wallet provider unavailable. Please open your wallet and try again."
    );
  }

  // Request accounts only if we don't already have access (avoids repeated popups)
  try {
    const accounts = await (provider as { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> }).request({
      method: "eth_accounts",
    }) as string[];
    if (!accounts || accounts.length === 0) {
      await (provider as { request: (args: { method: string }) => Promise<unknown> }).request({
        method: "eth_requestAccounts",
      });
    }
  } catch {
    await (provider as { request: (args: { method: string }) => Promise<unknown> }).request({
      method: "eth_requestAccounts",
    });
  }

  return await createViemAdapterFromProvider({
    provider,
    capabilities: { addressContext: "user-controlled" },
  } as Parameters<typeof createViemAdapterFromProvider>[0]);
}


// ── Singleton AppKit instance ────────────────────────────────────────
let _kitPromise: Promise<AppKit> | null = null;

async function getAppKit(): Promise<AppKit> {
  if (!_kitPromise) {
    _kitPromise = import("@circle-fin/app-kit").then(({ AppKit }) => (
      new AppKit({ kitKey: ARC_KIT_KEY } as ConstructorParameters<typeof AppKit>[0])
    ));
  }
  return _kitPromise;
}

// ── Pay Listing Fee (kit.send) ──────────────────────────────────────
/**
 * Sends a USDC listing fee to the treasury wallet.
 *
 * @param adapter - Viem adapter created by `createViemAdapterFromWallet`.
 * @param chainId - Target chain (Base Mainnet or Arc Mainnet).
 * @param amount  - USDC amount as a decimal string (e.g. "10").
 * @returns Transaction hash and explorer URL.
 */
export async function payListingFee(
  adapter: Awaited<ReturnType<typeof createViemAdapterFromWallet>>,
  chainId: PaymentChainId = 5042,
  amount: string = "10",
) {
  const kit = await getAppKit();
  const chain = chainString(chainId);

  const result = await kit.send({
    from: { adapter, chain },
    to: TREASURY_ADDRESS,
    amount,
    token: "USDC",
  } as unknown as Parameters<typeof kit.send>[0]);


  const txHash = extractTxHash(result);
  return { txHash, explorerUrl: getExplorerUrl(chainId, txHash) };
}

// ── Pay Agent Listing Fee (1 USDC) ──────────────────────────────────
/**
 * Sends the discounted 1 USDC AI-agent listing fee to the treasury.
 * Mirrors `payListingFee` but with a fixed 1 USDC amount.
 */
export async function payAgentListingFee(
  adapter: Awaited<ReturnType<typeof createViemAdapterFromWallet>>,
  chainId: PaymentChainId = 5042,
) {
  return payListingFee(adapter, chainId, "1");
}

// ── Pay Boost Fee (5 USDC) ──────────────────────────────────────────
/**
 * Sends a 5 USDC boost fee to the treasury to feature a listing for 30 days.
 */
export async function payBoostFee(
  adapter: Awaited<ReturnType<typeof createViemAdapterFromWallet>>,
  chainId: PaymentChainId = 5042,
) {
  return payListingFee(adapter, chainId, "5");
}

// ── Global fetch interceptor for Circle API ────────────────────────
/**
 * The Circle SDK calls `https://api.circle.com/v1/stablecoinKits/*` from
 * the browser, which is blocked by CORS on custom domains.
 *
 * We patch `globalThis.fetch` ONCE at module load so it doesn't matter when
 * the SDK captured its fetch reference — every Circle API request is
 * transparently rewritten to our `circle-proxy` edge function.
 */
const CIRCLE_API_ORIGIN = "https://api.circle.com";
// Derive the edge function URL from VITE_SUPABASE_URL (always set by Lovable/Supabase)
// e.g. https://xyzabc.supabase.co → https://xyzabc.supabase.co/functions/v1/circle-proxy
const _supabaseBase = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";
const PROXY_URL = _supabaseBase ? `${_supabaseBase}/functions/v1/circle-proxy` : "";
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

declare global {
  var __circleProxyInstalled: boolean | undefined;
}

if (typeof globalThis !== "undefined" && !globalThis.__circleProxyInstalled && PROXY_URL) {
  const originalFetch = globalThis.fetch.bind(globalThis);

  globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let url = "";
    if (typeof input === "string") url = input;
    else if (input instanceof URL) url = input.href;
    else if (input instanceof Request) url = input.url;

    if (!url || !url.startsWith(CIRCLE_API_ORIGIN)) {
      return originalFetch(input, init);
    }

    const u = new URL(url);
    const path = u.pathname + u.search;

    // The Circle service is owner-only (it uses a private key on the server).
    // The kit's optional usage log is answered locally so payments never wait on it.
    if (u.pathname === "/v1/stablecoinKits/logs") {
      return new Response(null, { status: 204 });
    }
    const adminHeaders = getStoredAdminHeaders();
    if (!adminHeaders) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
    
    // Extract method and body safely
    let method = "GET";
    let body: unknown;

    if (init) {
      method = init.method ?? "GET";
      if (init.body) {
        try { body = JSON.parse(init.body as string); } catch { body = init.body; }
      }
    } else if (input instanceof Request) {
      method = input.method;
      try { body = await input.clone().json(); } catch { /* ignore */ }
    }

    const MAX_ATTEMPTS = 3;
    let lastErr: unknown;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        console.log(`[circle-proxy] ${method} ${path} (attempt ${attempt}/${MAX_ATTEMPTS})`);
        const res = await originalFetch(PROXY_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${SUPABASE_ANON}`,
            apikey: SUPABASE_ANON,
            ...adminHeaders,
          },
          body: JSON.stringify({ method, path, body }),
        });

        if ((res.status >= 500 || res.status === 429) && attempt < MAX_ATTEMPTS) {
          const delay = 400 * Math.pow(2, attempt - 1);
          console.warn(`[circle-proxy] ${res.status} from proxy, retrying in ${delay}ms`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        if (!res.ok) {
          const text = await res.clone().text().catch(() => "");
          console.error(`[circle-proxy] ${res.status} ${res.statusText}: ${text}`);
        }
        return res;
      } catch (err) {
        lastErr = err;
        if (err instanceof TypeError && attempt < MAX_ATTEMPTS) {
          const delay = 400 * Math.pow(2, attempt - 1);
          console.warn(`[circle-proxy] network error, retrying in ${delay}ms`, err);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        throw err;
      }
    }
    throw lastErr ?? new Error("Swap service unreachable. Please check your connection and try again.");
  };

  globalThis.__circleProxyInstalled = true;
  console.debug("[arcAppKit] global circle-proxy fetch interceptor installed");
}

// ── Swap via App Kit ────────────────────────────────────────────────
/**
 * Executes a token swap via Circle App Kit.
 * @param slippage Slippage tolerance in percent (e.g. 0.5 = 0.5%). Default 0.5.
 */
export async function swapViaKit(
  adapter: Awaited<ReturnType<typeof createViemAdapterFromWallet>>,
  chainId: PaymentChainId,
  tokenIn: string,
  tokenOut: string,
  amount: string,
  slippage: number = 0.5,
) {
  const kit = await getAppKit();
  const chain = chainString(chainId);
  const slippageBps = Math.max(1, Math.round(slippage * 100));

  console.debug("[swapViaKit] start", { chain, tokenIn, tokenOut, amount, slippageBps });

  const doSwap = async () => {
    console.debug("[swapViaKit] kit.swap invoked");
    const r = await kit.swap({
      from: { adapter, chain },
      tokenIn,
      tokenOut,
      amountIn: amount,
      config: {
        slippageBps,
        allowanceStrategy: "approve",
        kitKey: ARC_KIT_KEY,
      },
    } as unknown as Parameters<typeof kit.swap>[0]);
    console.debug("[swapViaKit] kit.swap returned", r);
    return r;
  };

  const MAX_SWAP_ATTEMPTS = 2;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= MAX_SWAP_ATTEMPTS; attempt++) {
    try {
      const result = await doSwap();
      const txHash = extractTxHash(result);
      return { txHash };
    } catch (err) {
      lastErr = err;
      const fullMsg = [
        (err as { shortMessage?: string })?.shortMessage,
        (err as Error)?.message,
        (err as { details?: string })?.details,
        (err as { cause?: { message?: string } })?.cause?.message,
      ].filter(Boolean).join(" | ");
      console.error(`[swapViaKit] attempt ${attempt}/${MAX_SWAP_ATTEMPTS} failed:`, fullMsg, err);
      const msg = fullMsg.toLowerCase();
      const userRejected =
        msg.includes("user rejected") ||
        msg.includes("user denied") ||
        msg.includes("rejected the request");
      const isAuth = msg.includes("authorization failed") || msg.includes("unauthorized");
      const isProviderMissing = msg.includes("wallet provider unavailable") || msg.includes("no valid eip-1193");
      if (userRejected || isAuth || isProviderMissing || attempt >= MAX_SWAP_ATTEMPTS) throw err;
      console.warn(`[swapViaKit] transient failure, retrying in 600ms`);
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw lastErr;
}


export default getAppKit;
