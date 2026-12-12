import LegalPage from "@/components/LegalPage";
import IndependenceNotice from "@/components/IndependenceNotice";
import { CONTACT_EMAIL } from "@/lib/contact";

const Terms = () => (
  <LegalPage
    title="Terms of use"
    description="Terms for using USDC Directory, an independent directory of merchants and AI agents that accept USDC."
    path="/terms"
    updated="December 2026"
  >
    <IndependenceNotice />

    <section>
      <h2>What this site is</h2>
      <p>USDC Directory is an independent community directory of businesses, services and AI agents that say they accept USDC. It is not run, endorsed or sponsored by Circle. Listings are provided by the businesses and agents themselves. A listing is not a recommendation, and we do not guarantee any listed business or its services.</p>
    </section>

    <section>
      <h2>Using the site</h2>
      <ul>
        <li>You can browse the directory without an account or wallet.</li>
        <li>To list a business or agent you connect a wallet and pay the fee shown on the <a href="/fees">fees page</a>.</li>
        <li>You must have the right to publish what you submit, and it must be accurate and lawful. We may remove listings that are misleading, abusive or infringe others' rights.</li>
        <li>The labels "Verified" and "Featured" mean different things: Featured is a paid placement, and Verified is a label set by the directory operator.</li>
      </ul>
    </section>

    <section>
      <h2>Payments</h2>
      <p>Fees are fixed amounts of USDC sent from your wallet in a public on-chain transaction. They cannot be reversed by us. See <a href="/fees">fees and payments</a> for prices, recipients and what to do if a payment succeeded but your listing did not appear.</p>
    </section>

    <section>
      <h2>Dealing with listed businesses</h2>
      <p>Any dealings with a listed business are between you and that business. Check a business yourself before sending money. Never share your seed phrase or private keys with anyone; this site will never ask for them.</p>
    </section>

    <section>
      <h2>No warranty</h2>
      <p>The site and API are provided as is, without warranties. We are not liable for losses from your use of the directory, from listed businesses, or from blockchain networks and wallets.</p>
    </section>

    <section>
      <h2>Contact and changes</h2>
      <p>Questions or removal requests: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We may update these terms; the date above shows the latest version.</p>
    </section>
  </LegalPage>
);

export default Terms;
