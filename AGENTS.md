# Architecture Rules

- Load the main application through `AppBootstrap` so module-initialization failures render recovery UI instead of leaving an empty root.
- Vite config hardcodes the public backend URL/publishable key as fallbacks and fails the build if the URL is not project ddhytszijvfejnymrwgd, because .env is not present in published builds.
- Reuse `BrandLogo` and the official Circle USDC artwork for app identity so visible and discovery branding remain consistent.
- Keep agent API prices, payment checks, self-listing and boost in `supabase/functions/_shared/agents-core.ts`, imported by both `agents-api` and `mcp`, so HTTP and MCP can never drift apart.
- Admin requests authenticate with an 8-hour HMAC admin pass from `admin-session` (one owner-wallet signature per tab session, logic in `_shared/admin-session.ts`), so admin pages and background refreshes never trigger repeated wallet popups.
- Import the Buffer polyfill in `src/polyfills.ts` by file path (`../node_modules/buffer/index.js`), because a bare `buffer` import resolves to an empty Node built-in stub in the dev server and crashes the Solana payment code.
- Keep the CSP in `index.html` on an explicit host list for `script-src` and `frame-src` (no bare `https:`), and render site-identity disclaimers through `IndependenceNotice` / `src/lib/independence.ts`, because wallet security scanners score both; `src/test/site-trust.test.ts` guards them.
- `circle-proxy` (holds the private Circle kit key) accepts only a valid admin pass, never the public app token; anything public that needs Circle data must get its own narrowly scoped function, because the public token can be copied from the site.
- In the agent API, a boost must be paid by the listing's owner wallet (`gatePayment` `requirePayer`), checked before the payment is claimed or settled, so strangers cannot change another listing's placement.
