// Browser check of the PRODUCTION build (dist/) served by `vite preview`.
//
//   VITE_WALLET_CONNECT_PROJECT_ID=<id> bunx vite build
//   bunx vite preview --port 4173 --strictPort &
//   FONTCONFIG_FILE=<fontconfig with an emoji font> node scripts/e2e-prod.mjs
//
// A mock EIP-6963 wallet stands in for a browser extension. Chain RPC and the
// save/sign-in endpoints are answered locally, so nothing is written to the real
// backend and no funds move. What it proves: the strict CSP does not block
// wallet connect, the payment request and the admin sign-in request.
import { chromium } from "@playwright/test";

const BASE = process.env.E2E_BASE ?? "http://127.0.0.1:4173";
const OWNER = "0x13FA78ab20762c8F49B58D44DBc177a2Adb94D7c";
const USER = "0x2222222222222222222222222222222222222222";
const FAKE_TX = "0x" + "ab".repeat(32);
const TREASURY = OWNER;

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  :: " + detail : ""}`);
};

function mockWalletScript(account) {
  return `(() => {
    const account = ${JSON.stringify(account)};
    const calls = [];
    window.__walletCalls = calls;
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      window.__csp.push({ directive: e.violatedDirective, blocked: e.blockedURI, source: e.sourceFile || "" });
    });
    const provider = {
      isMetaMask: false,
      request: async ({ method, params }) => {
        calls.push({ method, params });
        switch (method) {
          case "eth_requestAccounts":
          case "eth_accounts": return [account];
          case "eth_chainId": return "0x13b2";
          case "net_version": return "5042";
          case "wallet_switchEthereumChain": return null;
          case "wallet_addEthereumChain": return null;
          case "wallet_getPermissions": return [];
          case "wallet_requestPermissions": return [{ parentCapability: "eth_accounts" }];
          case "personal_sign": return "0x" + "11".repeat(65);
          case "eth_sendTransaction": return ${JSON.stringify(FAKE_TX)};
          default: return null;
        }
      },
      on() {}, removeListener() {}, removeAllListeners() {},
    };
    const info = {
      uuid: "00000000-0000-4000-8000-000000000001",
      name: "Mock Wallet",
      icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIzMiIgaGVpZ2h0PSIzMiI+PHJlY3Qgd2lkdGg9IjMyIiBoZWlnaHQ9IjMyIiBmaWxsPSIjMDA4OCIvPjwvc3ZnPg==",
      rdns: "io.mock.wallet",
    };
    const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail: Object.freeze({ info, provider }) }));
    window.addEventListener("eip6963:requestProvider", announce);
    announce();
  })();`;
}

const jsonRpc = (body) => {
  const one = (r) => {
    const base = { jsonrpc: "2.0", id: r.id };
    switch (r.method) {
      case "eth_chainId": return { ...base, result: "0x13b2" };
      case "eth_blockNumber": return { ...base, result: "0x10" };
      case "eth_getTransactionReceipt":
        return { ...base, result: {
          transactionHash: FAKE_TX, blockHash: "0x" + "cd".repeat(32), blockNumber: "0x10",
          transactionIndex: "0x0", from: USER, to: "0x3600000000000000000000000000000000000000",
          cumulativeGasUsed: "0x5208", gasUsed: "0x5208", effectiveGasPrice: "0x1", status: "0x1",
          logs: [], logsBloom: "0x" + "00".repeat(256), type: "0x2", contractAddress: null } };
      case "eth_getTransactionByHash":
        return { ...base, result: { hash: FAKE_TX, blockNumber: "0x10", from: USER, to: "0x3600000000000000000000000000000000000000", input: "0x", value: "0x0", nonce: "0x0", gas: "0x5208", gasPrice: "0x1", type: "0x2" } };
      case "eth_getBlockByNumber":
        return { ...base, result: { number: "0x10", hash: "0x" + "cd".repeat(32), timestamp: "0x1", transactions: [], baseFeePerGas: "0x1", gasLimit: "0x1c9c380", gasUsed: "0x0" } };
      case "eth_getBalance": return { ...base, result: "0x0" };
      default: return { ...base, result: "0x0" };
    }
  };
  return Array.isArray(body) ? body.map(one) : one(body);
};

async function newContext(browser, account, seen) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(mockWalletScript(account));
  const rpc = async (route) => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || "{}"); } catch { /* ignore */ }
    seen.rpc.push(route.request().url());
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(jsonRpc(body)) });
  };
  // Keep the page light: skip image downloads (img-src is not what is being tested) and
  // trim the directory list to a few rows (the real request still goes out under the CSP).
  await context.route(/\.(png|jpe?g|webp|gif|svg|ico)(\?|$)/, (route) => route.abort());
  await context.route("https://rpc.mainnet.arc.io/**", rpc);
  await context.route("https://rpc.walletconnect.org/**", rpc);
  await context.route("**/api/submit-listing", async (route) => {
    seen.save = JSON.parse(route.request().postData() || "{}");
    await route.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ error: "mock: payment not found" }) });
  });
  await context.route("**/api/admin-session", async (route) => {
    seen.adminSession = JSON.parse(route.request().postData() || "{}");
    await route.fulfill({ status: 401, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ error: "mock: not signed by owner" }) });
  });
  return context;
}

const cspViolations = async (page) => page.evaluate(() => window.__csp ?? []).catch(() => []);

// The injected mock wallet is picked up by wagmi's auto-reconnect, so the page may already be
// connected; otherwise open the AppKit modal and choose it.
async function connectViaModal(page) {
  await page.waitForTimeout(2500);
  if ((await page.locator('button:has-text("0x")').count()) > 0) return "auto-connected";
  const connect = page.locator('button:has-text("Connect")').first();
  try {
    await connect.click({ timeout: 20000 });
  } catch (err) {
    const state = await page.evaluate(() => ({
      text: document.body.innerText.slice(0, 240).replace(/\n/g, " | "),
      buttons: [...document.querySelectorAll("button")].map((b) => (b.innerText || b.getAttribute("aria-label") || "").slice(0, 24)).slice(0, 12),
    })).catch(() => ({}));
    throw new Error("Connect button not found. Page state: " + JSON.stringify(state));
  }
  const wallet = page.getByText("Mock Wallet", { exact: false }).first();
  await wallet.waitFor({ timeout: 20000 });
  await wallet.click();
  return "modal";
}

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--js-flags=--max-old-space-size=1024"] });
const consoleErrors = [];
const allCsp = [];

try {
  // 1. Home loads under the production CSP, with real data and no violations.
  {
    const seen = { rpc: [] };
    const ctx = await newContext(browser, USER, seen);
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    page.on("pageerror", (e) => consoleErrors.push("pageerror: " + e.message));
    // Needs an emoji font in the sandbox (FONTCONFIG_FILE); headless Chromium crashes without one.
    const homeResp = await page.goto(BASE, { waitUntil: "load", timeout: 90000 });
    await page.locator('a[href^="/merchant/"]').first().waitFor({ timeout: 45000 }).catch(() => {});
    // The policy is a response header (src/start.ts); older builds used a meta tag.
    const csp = homeResp?.headers()["content-security-policy"] ?? (await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content") ?? ""));
    record("production CSP present on page", /script-src 'self'[ ;]/.test(csp) && !/unsafe-eval/.test(csp.split("script-src")[1].split(";")[0]));
    // The server-rendered page text also has an h1, so look for the real app: header button, no recovery screen.
    const homeText = await page.evaluate(() => document.body.innerText);
    record("app boots (real app rendered, no recovery screen)", !/couldn.t load/i.test(homeText) && (await page.locator('button:has-text("Connect")').count()) + (await page.locator('button:has-text("0x")').count()) > 0);
    record("no script errors while loading the home page", !consoleErrors.some((e) => /TypeError|ReferenceError|is not defined|Cannot read properties/.test(e)), consoleErrors.find((e) => /TypeError|ReferenceError|Cannot read/.test(e))?.slice(0, 120));
    record("directory loads real listings from the backend under the CSP", (await page.locator('a[href^="/merchant/"]').count()) > 0);
    // Probe connect-src: allowed hosts answer (any status); a host outside the list is blocked.
    const probe = (url) => page.evaluate(async (u) => { try { await fetch(u, { mode: "no-cors" }); return "allowed"; } catch { return "blocked"; } }, url);
    record("CSP allows the backend host", (await probe("https://ddhytszijvfejnymrwgd.supabase.co/rest/v1/")) === "allowed");
    record("CSP allows the USDC supply API (home ticker)", (await probe("https://api.coingecko.com/api/v3/ping")) === "allowed");
    record("CSP allows the paid API host (status page checks)", (await probe("https://api.usdc.directory/")) === "allowed");
    record("CSP allows WalletConnect RPC", (await probe("https://rpc.walletconnect.org/v1/")) === "allowed");
    record("CSP blocks an unlisted host", (await probe("https://example.com/")) === "blocked");
    const inlineRan = await page.evaluate(() => {
      const el = document.createElement("script");
      el.textContent = "window.__inlineRan = true";
      document.head.appendChild(el);
      return window.__inlineRan === true;
    });
    record("CSP blocks inline scripts", inlineRan === false);

    // Other routes must render without the "couldn't load" recovery screen or a dead pay card.
    const visit = async (path, waitMs = 6000) => {
      const pg = await ctx.newPage();
      const errs = [];
      pg.on("pageerror", (e) => errs.push(e.message.slice(0, 120)));
      pg.on("console", (m) => { if (m.type() === "error" && /hydrat|#418|#423|#425/i.test(m.text())) errs.push("hydration: " + m.text().slice(0, 100)); });
      await pg.goto(BASE + path, { waitUntil: "load", timeout: 90000 });
      await pg.waitForTimeout(waitMs);
      const text = await pg.evaluate(() => document.body.innerText);
      await pg.close();
      return { text, errs };
    };
    for (const route of ["/fees", "/privacy", "/terms", "/about", "/ai-agents", "/api-docs", "/submit", "/submit/ai-agent"]) {
      const r = await visit(route);
      record(`route ${route} renders (no recovery screen, no page errors)`, !/couldn.t load/i.test(r.text) && r.errs.length === 0 && r.text.length > 200, r.errs[0]);
    }
    const st = await visit("/status", 9000);
    record("/status shows the paid API as reachable", !/Unreachable right now/i.test(st.text) && /Paid Agent API/i.test(st.text));
    const firstMerchant = await page.locator('a[href^="/merchant/"]').first().getAttribute("href");
    if (firstMerchant) {
      const m = await visit(firstMerchant);
      record("merchant page has no dead 'Send USDC' card", !/Send USDC/i.test(m.text) && m.text.length > 200);
    }

    // 2. Wallet connect through the AppKit modal.
    const how = await connectViaModal(page);
    await page.waitForTimeout(3000);
    const calls = await page.evaluate(() => window.__walletCalls.map((c) => c.method));
    const shown = await page.locator('button:has-text("0x2222")').count();
    record("wallet connect: wallet connected and address shown in the header", shown > 0, `${how}; wallet calls: ${[...new Set(calls)].join(",")}`);
    allCsp.push(...(await cspViolations(page)));
    await ctx.close();
  }

  // 2b. AppKit modal with no wallet installed: its own network calls (wallet list, fonts, relay) must pass the CSP.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(() => {
      window.__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => window.__csp.push({ directive: e.violatedDirective, blocked: e.blockedURI, source: e.sourceFile || "" }));
    });
    await ctx.route(/\.(png|jpe?g|webp|gif|svg|ico)(\?|$)/, (route) => route.abort());
    const page = await ctx.newPage();
    const hosts = new Set();
    page.on("request", (r) => { try { hosts.add(new URL(r.url()).host); } catch { /* ignore */ } });
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    await page.goto(BASE + "/fees", { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(2500);
    await page.locator('button:has-text("Connect")').first().click({ timeout: 20000 });
    await page.waitForTimeout(9000);
    const modalText = await page.evaluate(() => {
      const m = document.querySelector("w3m-modal, appkit-modal");
      return m ? (m.shadowRoot?.textContent ?? "").length : 0;
    });
    record("AppKit modal opens and renders without a wallet extension", modalText > 0, `modal content length ${modalText}`);
    const wc = [...hosts].filter((h) => /walletconnect|reown|web3modal|coinbase/.test(h));
    record("AppKit modal talks to wallet services (all allowed by CSP)", wc.length > 0, wc.join(", "));
    allCsp.push(...(await cspViolations(page)));
    await ctx.close();
  }

  // 3. Listing payment: plain USDC transfer to the treasury.
  {
    const seen = { rpc: [] };
    const ctx = await newContext(browser, USER, seen);
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    await page.goto(BASE + "/submit", { waitUntil: "load", timeout: 60000 });
    await page.locator("#submit-company-name").fill("E2E Test Co");
    await page.locator("#submit-description").fill("Automated production-build check.");
    await page.getByRole("button", { name: /Payments/ }).first().click();
    await page.getByRole("button", { name: /^Next/ }).click();
    await connectViaModal(page);
    await page.waitForTimeout(3000);
    await page.getByRole("button", { name: /Global/ }).first().click().catch(() => {});
    await page.getByRole("button", { name: /^Next/ }).click(); // -> preview
    await page.getByRole("button", { name: /^Next/ }).click(); // -> tier
    await page.getByRole("button", { name: /^Next/ }).click(); // -> pay
    const explainer = await page.getByTestId("payment-explainer").count();
    record("how-payments-work box shown before the pay button", explainer > 0);
    await page.getByRole("button", { name: /Pay 3 USDC on/ }).click({ timeout: 20000 });
    await page.waitForTimeout(6000);
    const calls = await page.evaluate(() => window.__walletCalls);
    const tx = calls.find((c) => c.method === "eth_sendTransaction");
    const p = tx?.params?.[0];
    const data = (p?.data ?? "").toLowerCase();
    record("payment: eth_sendTransaction sent to the Arc USDC contract", p?.to?.toLowerCase() === "0x3600000000000000000000000000000000000000", p?.to);
    record("payment: plain transfer(treasury, 3 USDC), no approval", data.startsWith("0xa9059cbb") && data.includes(TREASURY.slice(2).toLowerCase()) && data.endsWith((3_000_000).toString(16).padStart(64, "0")), data.slice(0, 10));
    record("payment: no approve/permit calls", !calls.some((c) => /approve|permit|signTypedData/i.test(JSON.stringify(c))));
    record("payment: save request reached the backend (CSP allows connect)", seen.save?.tx_hash === FAKE_TX, JSON.stringify(seen.save ?? {}).slice(0, 120));
    // The mocked backend answers 400: the page must keep the payment, say why, and offer to save with it (no second charge).
    const afterText = await page.evaluate(() => document.body.innerText);
    record("refused listing details: payment kept and the page offers 'Save with my existing payment'", /Save with my existing payment/.test(afterText) && /payment is safe/i.test(afterText));
    record("refused listing details: no second pay button is shown", (await page.getByRole("button", { name: /Pay 3 USDC on/ }).count()) === 0);
    allCsp.push(...(await cspViolations(page)));
    await ctx.close();
  }

  // 3b. My Listings: sign-in by signature, list from the server, boost with the hash kept across a refresh.
  {
    const seen = { rpc: [] };
    const ctx = await newContext(browser, USER, seen);
    const mine = { id: "d281d350-9057-4f4e-b992-0373d9c2d3f3", name: "E2E Listing", description: "Mock listing", logo_url: null, logo_emoji: null, categories: ["Payments"], boosted_until: null, featured: false };
    let listReq = null;
    let boostCalls = 0;
    let serveListings = [mine];
    await ctx.route("**/api/my-listings", async (route) => {
      listReq = JSON.parse(route.request().postData() || "{}");
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ listings: serveListings }) });
    });
    await ctx.route("**/api/boost-listing", async (route) => {
      boostCalls++;
      await route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: "mock: all featured slots taken. Your payment was not used." }) });
    });
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    await page.goto(BASE + "/my-listings", { waitUntil: "load", timeout: 60000 });
    await connectViaModal(page);
    await page.waitForTimeout(3000);
    record("my listings: asks to sign instead of silently showing nothing", (await page.getByRole("button", { name: /Sign to show my listings/ }).count()) > 0);
    await page.getByRole("button", { name: /Sign to show my listings/ }).click({ timeout: 20000 });
    await page.waitForTimeout(4000);
    const calls = await page.evaluate(() => window.__walletCalls);
    const sign = calls.find((c) => c.method === "personal_sign");
    const raw = sign ? String(sign.params?.[0] ?? "") : "";
    const readable = /^0x/.test(raw) ? Buffer.from(raw.slice(2), "hex").toString("utf8") : raw;
    record("my listings: wallet asked to sign a plain message that moves no funds", /show my listings/.test(readable) && /does not send funds or approve anything/.test(readable), readable.slice(0, 60).replace(/\n/g, " "));
    record("my listings: signed request reached the server", listReq?.address?.toLowerCase() === USER && /show my listings/.test(listReq?.message ?? "") && /^0x/.test(listReq?.signature ?? ""));
    record("my listings: the wallet's listing is shown with Boost and Edit", (await page.getByText("E2E Listing").count()) > 0 && (await page.getByRole("button", { name: /Boost.*25 USDC/ }).count()) > 0);
    record("my listings: no database function errors in the console", !consoleErrors.some((e) => /get_my_listings|permission denied for function/.test(e)));
    await page.getByRole("button", { name: /Boost.*25 USDC/ }).first().click({ timeout: 20000 });
    await page.waitForTimeout(7000);
    const calls2 = await page.evaluate(() => window.__walletCalls);
    const boostTx = calls2.find((c) => c.method === "eth_sendTransaction");
    const bd = (boostTx?.params?.[0]?.data ?? "").toLowerCase();
    record("boost: plain transfer(treasury, 25 USDC) on Arc, no approval", bd.startsWith("0xa9059cbb") && bd.endsWith((25_000_000).toString(16).padStart(64, "0")) && !calls2.some((c) => /approve|permit|signTypedData/i.test(JSON.stringify(c))), bd.slice(0, 20));
    record("boost: server was asked to apply it", boostCalls >= 1);
    const stored = await page.evaluate(() => sessionStorage.getItem("usdcdir:unapplied-boost"));
    record("boost: a payment the server did not apply is remembered (no second charge)", !!stored && stored.includes(FAKE_TX), stored ?? "");
    await page.reload({ waitUntil: "load" });
    await page.waitForTimeout(4000);
    record("boost: after a refresh the page offers 'Retry boost' instead of charging again", (await page.getByText(/Retry boost/).count()) > 0);
    // Edit page: ownership is proven before any payment is asked for.
    await page.goto(BASE + "/edit/" + mine.id, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(5000);
    record("edit: the owner sees the 1 USDC payment step (ownership checked by signature, not the closed database function)", (await page.getByRole("button", { name: /Pay 1 USDC on/ }).count()) > 0);
    serveListings = [];
    await page.evaluate(() => sessionStorage.clear());
    await page.goto(BASE + "/edit/" + mine.id, { waitUntil: "load", timeout: 60000 });
    await page.waitForTimeout(4000);
    const signBtn = page.getByRole("button", { name: /Sign to confirm ownership/ });
    record("edit: before paying, a visitor is asked to prove ownership", (await signBtn.count()) > 0 && (await page.getByRole("button", { name: /Pay 1 USDC on/ }).count()) === 0);
    await signBtn.click({ timeout: 20000 });
    await page.waitForTimeout(4000);
    record("edit: a wallet that does not own the listing is stopped before paying", /Unauthorized/.test(await page.evaluate(() => document.body.innerText)));
    allCsp.push(...(await cspViolations(page)));
    await ctx.close();
  }

  // 4. Admin sign-in: plain-text signature request to the admin-session endpoint.
  {
    const seen = { rpc: [] };
    const ctx = await newContext(browser, OWNER, seen);
    const page = await ctx.newPage();
    page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
    await page.goto(BASE + "/admin/payments", { waitUntil: "load", timeout: 60000 });
    await connectViaModal(page);
    await page.waitForTimeout(8000);
    const calls = await page.evaluate(() => window.__walletCalls);
    const sign = calls.find((c) => c.method === "personal_sign");
    const msg = sign ? String(sign.params?.[0] ?? "") : "";
    const readable = /^0x/.test(msg) ? Buffer.from(msg.slice(2), "hex").toString("utf8") : msg;
    record("admin sign-in: wallet asked for a personal_sign message", !!sign, readable.slice(0, 80).replace(/\n/g, " "));
    record("admin sign-in: message says it does not move funds", /does not (authorize|move)|cannot move/i.test(readable), "");
    record("admin sign-in: request reached admin-session (CSP allows connect)", !!seen.adminSession, JSON.stringify(seen.adminSession ?? {}).slice(0, 80));
    allCsp.push(...(await cspViolations(page)));
    await ctx.close();
  }
} catch (err) {
  record("script completed without throwing", false, String(err).split("\n").slice(0, 12).join(" / "));
} finally {
  await browser.close();
}

const uniq = (arr) => [...new Map(arr.map((v) => [`${v.directive}|${v.blocked}`, v])).values()];
// Expected: the probes above (example.com, inline) and the Coinbase Wallet SDK's inlined telemetry
// script (blocked on purpose; the SDK fires it and forgets it). Anything else is a real violation.
const expected = (v) => /example\.com/.test(v.blocked) || v.blocked === "eval" || v.blocked === "inline";
const violations = uniq(allCsp).filter((v) => !expected(v));
console.log("\nCSP violations seen:", violations.length);
for (const v of violations) console.log(`  ${v.directive}  blocked=${v.blocked}`);
const csErr = [...new Set(consoleErrors.filter((e) => /Content Security Policy|Refused to/i.test(e) && !/example\.com|unsafe-eval|evaluating a string|inline script/i.test(e)))];
for (const e of csErr.slice(0, 20)) console.log("  console:", e.slice(0, 200));
record("no CSP violations during the run", violations.length === 0 && csErr.length === 0);

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
