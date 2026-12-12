# Reduce the MetaMask "malicious site" warning

## What the analysis found

- usdc.directory is not on MetaMask's public phishing list, nor on the ScamSniffer, Phantom or Polkadot scam lists (checked today).
- The warning therefore comes from MetaMask's automatic checker (Blockaid), which scores how a site looks and behaves.
- The app itself is safe: it only asks for fixed USDC transfers to the treasury and a plain text admin sign-in. No approvals or unlimited allowances.
- Four things on the site raise its risk score:
  1. No statement anywhere that the site is independent and not run by Circle.
  2. The icon the site sends to wallets is a broken link (returns "not found").
  3. The site's script safety rules allow scripts from any outside address.
  4. The site name and logo are Circle's USDC brand (kept, by your choice).

## What will change

1. **Independence notice**
   - Add a clear line in the footer of every page: "USDC Directory is an independent community directory. Not affiliated with, endorsed by or operated by Circle. USDC is a trademark of Circle Internet Group."
   - Repeat it on the About page and next to the Connect Wallet and payment steps on the listing pages.
   - Add the same statement to the search description, the install details, the agent instructions file and the API description, so scanners reading those see it too.

2. **Fix the wallet identity icon**
   - Point the icon wallets show during connection to the existing working logo file instead of the broken link.
   - Change the wallet description to say "Independent directory of merchants and AI agents accepting USDC".
   - Always send the main address usdc.directory as the site identity on the live site.

3. **Tighten script safety rules**
   - Replace "any outside script allowed" with a short list of only the services the app really uses (wallet connection, Lovable visitor counter).
   - Allow the wallet window's font, which is currently blocked.
   - Check in the preview that wallet connect, listing payment steps and admin sign-in still open with no blocked-content errors.

4. **Clearer wallet prompts**
   - Make the admin sign-in text state the site address and that signing "does not move funds or grant any permission".

5. **Updated dispute reports**
   - Refresh the false-positive report document with today's evidence (clean on four public lists, independence notice live, fixed identity icon) so it is ready to send.

6. **Checks**
   - Add automated checks that the independence notice, the wallet icon link and the script safety rules stay in place.
   - Run all existing checks and confirm the build passes.

## What this will and will not do

- It removes the signals within the site's control and gives Blockaid's reviewers a clean case.
- It cannot remove the existing flag by itself. The flag clears only after Blockaid re-reviews the site, which needs the one-time report to be sent (about 2 minutes, link is in the report document).
- Because the Circle logo stays as the site's own identity, the checker may keep treating the site as a look-alike. If the flag stays after the review, switching to an original logo is the next step.
- Changes go live on usdc.directory only after publishing.

## Technical details

- `src/components/Web3Provider.tsx`: `metadata.icons` -> `https://usdc.directory/usdc-logo.png`; `metadata.url` fixed to `https://usdc.directory` on the production host, origin elsewhere; new description.
- `index.html`: CSP `script-src` drop `https:` wildcard and `'unsafe-eval'` if the wallet libraries run without it (verify in browser; keep `'wasm-unsafe-eval'` if needed); add `https://fonts.reown.com` to `font-src`; narrow `frame-src` to Reown/WalletConnect verify hosts.
- `src/components/Footer.tsx`, `src/pages/About.tsx`, `src/components/ArcPaymentPanel.tsx`, `src/pages/Submit.tsx`, `src/pages/SubmitAIAgent.tsx`: shared `IndependenceNotice` component.
- `public/manifest.webmanifest`, `public/llms.txt`, `public/openapi.json` (`info.description`), `src/components/SEO.tsx` JSON-LD `disambiguatingDescription`.
- `src/lib/adminAuth.ts` and `supabase/functions/_shared/admin-session.ts`: message text changed on both sides together, then redeploy `admin-session`.
- Tests in `src/test`: notice present, wallet icon URL resolves to an existing public file, CSP has no bare `https:` in `script-src`.
- `/mnt/documents/false-positive-reports.md` regenerated as a new version.
