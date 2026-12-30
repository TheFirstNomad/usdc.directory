# Security runbook

Why this exists: MetaMask (via Blockaid) flags usdc.directory as a wallet drainer. The code review found no drainer behaviour (no approvals, permits or typed-data signatures; payments are a plain USDC transfer). The flag is a domain reputation verdict. This runbook covers what only the site owner can check and keep healthy.

## Domain (usdc.directory)
- Registrar: Unstoppable Domains. Registered 2026-02-11 on a one-year term, expires **2027-02-11**. Renew for several years.
- Turn on the registrar's transfer lock and DNSSEC (Cloudflare provides the DS record).
- Protect the registrar, Cloudflare, GitHub and Lovable accounts with hardware-key or passkey 2FA.
- Cloudflare: review Workers, Transform/Redirect rules and Page Rules for anything that injects scripts or rewrites responses.

## Does the live site match the repo?
1. `curl -s https://usdc.directory | grep -o 'src="[^"]*"'` lists the scripts.
2. Download each one and compare its hash with a local `bun run build` of the same commit.
3. Any script not produced by the build is a red flag; stop and investigate.

## Keys and wallets
- The fee wallet `0x13FA...4D7c` is also the admin sign-in wallet. Prefer a multisig (Safe) for receiving fees and a separate wallet for admin sign-in. Changing wallet addresses in code needs the owner's explicit approval.
- Rotate the Circle kit key (`ARC_KIT_KEY`, a server secret) if it was ever exposed. The client no longer reads any `VITE_ARC_KIT_KEY`.
- Review GitHub collaborators, deploy keys and tokens, and Lovable members and connected apps.

## Removed backend function: circle-proxy
`circle-proxy` (and its config entry and path helper) was removed from the repo because nothing calls it any more. Removing it from the repo does **not** undeploy it, so by hand:
1. Delete the deployed `circle-proxy` edge function (Lovable Cloud / backend functions list).
2. Delete the `ARC_KIT_KEY` secret.
3. **Rotate the Circle kit key** in the Circle Console (`ARC_KIT_KEY`): it was exposed earlier in a committed `.env` and is no longer needed, so revoke it rather than keep it.

## Wallet connection project id
The Reown/WalletConnect project id is a public identifier. `vite.config.ts` defaults to the site's existing id; set `VITE_WALLET_CONNECT_PROJECT_ID` only to switch projects. In the Reown dashboard, allow-list `usdc.directory` (and `www.usdc.directory`) so other sites cannot use the id.

## Content-Security-Policy
`vite-plugins/csp.ts` injects a strict CSP into production builds only (dev and preview keep a permissive one). When a new wallet, RPC or API host is added, add it to the lists in that file. Known side effect: the Coinbase Wallet SDK's inlined telemetry script is blocked (harmless). `frame-ancestors` cannot be set from a meta tag.

## Failed boosts: find affected users
Before this fix the My Listings boost button sent 5 USDC while the server required 25, so those boosts were rejected after payment. To find them, list incoming 5 USDC transfers to the EVM treasury on Arc and compare with `agent_boosts.payment_id`; any 5 USDC transfer with no matching boost and a sender that owns a listing is a candidate for a refund or a manual boost.
Agent listings also charged 3 USDC from the UI while advertising 1 USDC; the extra 2 USDC from those payments can be refunded.

## Reputation reports
- Blockaid: https://report.blockaid.io/verifiedProject and https://report.blockaid.io/mistake
- Reply on the existing Blockaid ticket with links to /fees, /privacy, /terms and example listing transaction hashes.
- Check status: `curl "https://dapp-scanning.api.cx.metamask.io/scan?url=https://usdc.directory"` (cleared when `recommendedAction` is `NONE`).


## Production build and checks (updated Dec 30, 2026)

The app is a TanStack Start server-rendered site on Cloudflare Workers (since Dec 24). Payment routes
live in `src/routes/api/*` and `src/lib/backend/*`; the paid agent API and MCP server are still
Supabase functions behind `api.usdc.directory`.

- Install with `bun` 1.5 or newer. Older bun versions cannot read `bun.lock` (lockfile v2) and silently
  resolve different package versions, which breaks the build (`@noble/hashes` mismatch).
- The CSP is a response header from `src/start.ts` using `src/lib/csp.ts`. When a page starts calling a
  new host from the browser, add it there; `src/test/csp.test.ts` checks the hosts the status page uses.
- Local production-mode check: `NITRO_PRESET=node-server bunx vite build`, then
  `PORT=4173 HOST=127.0.0.1 node .output/server/index.mjs`, then `node scripts/e2e-prod.mjs`
  (needs Playwright's chromium-headless-shell, its system libraries and an emoji font; see the script header).
- `scripts/check-crawlers.sh` checks the live site, the paid API and the MCP server (never pays).
- Crawlers: each public route sends its own head, plus a short visually hidden text summary inside the
  loading shell (`src/lib/page-summary.ts`). Private pages get none.
- Guard tests live in `src/test`. Lovable moved earlier copies into `.lovable/migrate-to-tanstack/test-backups/`
  during the migration; the working copies are the ones in `src/test`.
- Domain renewal (expires 2027-02-11), transfer lock and DNSSEC are still manual steps.

## Blank "couldn't load" page after publishing (Dec 30, 2026)

Cause: the Cloudflare build replaced `node:buffer`, `node:events`, `node:util` and `node:string_decoder`
with empty stubs in the browser bundle. The wallet code (safe-buffer and others) then crashed at load
("Cannot read properties of undefined (reading 'from')") and the app showed only the recovery screen.
A build with Nitro's `node-server` preset hid the problem, so local checks passed while production failed.

- `vite.config.ts` now maps those four modules to real browser packages for the client bundle only.
- Always test the Cloudflare build: `bunx vite build`, `bunx wrangler dev -c .output/server/wrangler.json --port 4174`,
  then `E2E_BASE=http://127.0.0.1:4174 node scripts/e2e-prod.mjs`.
- `node scripts/check-bundle.mjs` fails if any browser script still imports an empty Node-module stub.
- If the site shows "couldn't load" again, open DevTools: the first console error names the failing library.
