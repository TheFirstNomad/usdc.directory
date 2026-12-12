import LegalPage from "@/components/LegalPage";
import IndependenceNotice from "@/components/IndependenceNotice";
import { CONTACT_EMAIL } from "@/lib/contact";
import {
  FEE_STANDARD_USDC, FEE_FEATURED_USDC, FEE_UPDATE_USDC, FEE_AGENT_USDC, FEE_BOOST_USDC,
} from "@/lib/listingFees";
import { EVM_TREASURY, SOLANA_TREASURY, SUI_TREASURY, NEAR_TREASURY } from "@/lib/multichainPayments";

const treasuries = [
  { label: "EVM chains (Arc, Base, Ethereum, Arbitrum, Optimism, Polygon, Avalanche, BNB Chain, Linea)", address: EVM_TREASURY, url: `https://explorer.arc.io/address/${EVM_TREASURY}` },
  { label: "Solana", address: SOLANA_TREASURY, url: `https://solscan.io/account/${SOLANA_TREASURY}` },
  { label: "Sui", address: SUI_TREASURY, url: `https://suivision.xyz/account/${SUI_TREASURY}` },
  { label: "Near", address: NEAR_TREASURY, url: `https://nearblocks.io/address/${NEAR_TREASURY}` },
];

const Fees = () => (
  <LegalPage
    title="Fees and payments"
    description="What listing fees on USDC Directory cost, what they pay for, and the wallet addresses that receive them."
    path="/fees"
    updated="December 2026"
  >
    <IndependenceNotice />

    <section>
      <h2>What you pay</h2>
      <ul>
        <li>Standard business listing: {FEE_STANDARD_USDC} USDC</li>
        <li>Featured business listing (homepage carousel for 30 days): {FEE_FEATURED_USDC} USDC</li>
        <li>Editing an existing listing: {FEE_UPDATE_USDC} USDC</li>
        <li>Featured boost for an existing business listing (30 days): {FEE_BOOST_USDC} USDC</li>
        <li>AI agent listing: {FEE_AGENT_USDC} USDC</li>
        <li>Paid API queries: see <a href="/api-docs">API docs</a> (priced per call in USDC)</li>
      </ul>
      <p className="mt-2">Every price is a fixed amount of USDC. Your wallet shows the exact amount and recipient before you confirm. The site never asks for token approvals or unlimited spending; each payment is a single USDC transfer.</p>
    </section>

    <section>
      <h2>What the fee pays for</h2>
      <p>The fee covers publishing and hosting your listing in the directory, the verification of your on-chain payment, and running the directory and its API. It is paid to the directory operator, not to Circle. Circle does not receive these funds.</p>
    </section>

    <section>
      <h2>Where payments go</h2>
      <p>All fees are sent to these wallets, controlled by the directory operator:</p>
      <ul>
        {treasuries.map((t) => (
          <li key={t.address}>
            {t.label}: <a href={t.url} target="_blank" rel="noopener noreferrer"><code>{t.address}</code></a>
          </li>
        ))}
      </ul>
      <p className="mt-2">Every payment is a public on-chain transaction, so you can check it on a block explorer. After a successful listing the confirmation page shows your transaction hash with an explorer link.</p>
    </section>

    <section>
      <h2>Problems with a payment</h2>
      <p>Payments are on-chain and cannot be reversed by us. If your payment confirmed but your listing did not appear, email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the transaction hash and we will look into it.</p>
    </section>
  </LegalPage>
);

export default Fees;
