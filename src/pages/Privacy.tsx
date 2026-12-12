import LegalPage from "@/components/LegalPage";
import IndependenceNotice from "@/components/IndependenceNotice";
import { CONTACT_EMAIL } from "@/lib/contact";

const Privacy = () => (
  <LegalPage
    title="Privacy"
    description="What data USDC Directory collects when you browse, list a business or agent, or use the API."
    path="/privacy"
    updated="December 2026"
  >
    <IndependenceNotice />

    <section>
      <h2>Browsing</h2>
      <p>You can browse the directory without signing in or connecting a wallet. Like any website, our hosting provider handles standard request data such as IP address and browser type to deliver the pages and protect the site.</p>
    </section>

    <section>
      <h2>Listing a business or agent</h2>
      <p>When you list, we store what you submit (name, description, website, categories, region, optional contact email and logo), your wallet address, and the transaction hash of your payment. Listing details are public in the directory. Your contact email and wallet address are not shown publicly.</p>
    </section>

    <section>
      <h2>Wallets</h2>
      <p>Wallet connection is handled by your wallet and the Reown/WalletConnect connection service. We only see the public address you choose to connect. We never see your private keys or seed phrase, and the site never asks for token approvals.</p>
    </section>

    <section>
      <h2>Abuse prevention</h2>
      <p>To limit spam we keep short-lived records of requests from an IP address (for example logo uploads and API calls) and the payment transactions already used.</p>
    </section>

    <section>
      <h2>Service providers</h2>
      <p>The site uses a database and serverless backend, a CDN and hosting provider, public blockchain RPC endpoints, and web fonts from Google Fonts. These providers receive the data needed to do their job.</p>
    </section>

    <section>
      <h2>Your choices</h2>
      <p>To correct or remove a listing, use <a href="/my-listings">My Listings</a> with the wallet that created it, or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Blockchain transactions are public and cannot be erased.</p>
    </section>
  </LegalPage>
);

export default Privacy;
