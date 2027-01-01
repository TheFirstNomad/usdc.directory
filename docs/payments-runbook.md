# Payments runbook

How paid actions work, what can go wrong, and how to make a user whole. Updated Jan 1, 2027.

## Paid actions

| Action | Fee | Where it is saved |
| --- | --- | --- |
| Business listing | 3 USDC (28 featured) | `partners` + `submissions` |
| Listing update | 1 USDC | `partners` + `submissions` |
| Boost (30 days, 8 slots) | 25 USDC | `partners` (`boosted_until`) |
| AI agent listing | 1 USDC | `partners` |
| Paid API read | 0.01 USDC | none (counted in the ledger) |

Every payment is a plain USDC `transfer` to the treasury. The server checks the transfer on-chain, then
consumes the transaction hash once in `used_payments` (`chain`, `tx_hash`, `feature`, and since Jan 1, 2027
`amount_usdc` and `payer`). A hash that is refused before that point (wrong details, no free slot, wrong
owner) is **not consumed** and can still be used.

## Someone paid and got nothing

1. Get their transaction hash and chain.
2. Look it up: `select * from used_payments where tx_hash = '<hash lowercased>';`
   - Row exists and the service was delivered: nothing to do.
   - Row exists but the listing or boost is missing: the delivery failed after the claim. Deliver it by hand, or
     delete the row so the user can retry with the same hash (`releasePayment` does this automatically when the
     database write fails).
   - No row: the payment was never used. The user can finish from the same page: the listing form now keeps the
     hash and offers "Save with my existing payment" (no second charge). If they cannot, refund from the treasury.
3. Unused payments in bulk: export the treasury's incoming USDC transfers from each chain's explorer and compare
   the hashes with `used_payments`. Transfers of 1, 3, 5, 25 or 28 USDC that are not in the table paid for nothing.
   Amounts paid before Jan 1, 2027 for the old 5 USDC boost and 3 USDC agent listing are refund candidates.

## Why a listing used to fail after payment (fixed Jan 1, 2027)

The listing form offered categories the server refused ("Exchange", "Merchant / Retail" and nine more). One shared
list now lives in `src/lib/categories.ts`; the form checks it before payment and a test fails if they drift.
If the server still refuses details after a payment, the page says which detail, keeps the hash, and lets the user
fix it and save with the same payment.

## My Listings and ownership

The two database functions behind My Listings were closed to the public on May 22, 2026. The page now asks the wallet
for a plain signature (no funds, valid one hour, kept in the browser tab) and `/api/my-listings` returns only that
wallet's listings. Edits check ownership the same way before any payment. Smart-contract wallets (Safe) and
Solana, Sui and Near wallets cannot sign in yet; their listings can still be edited at `/edit/<id>` by the wallet
that paid, and only that wallet is accepted by the server.

## Boost rules

- 8 featured slots. The page checks for a free slot before charging; the server checks again and refuses without
  consuming the payment. Featured-at-listing (28 USDC) uses the same cap.
- A boost payment that was sent but not applied is stored in the browser tab and offered as "Retry boost".

## Revenue in the admin monitor

`/admin/payments` adds up business listings and updates from `submissions` plus agent listings, boosts and paid API
calls from `used_payments.amount_usdc`. Rows older than Jan 1, 2027 have no amount in the ledger, so agent, boost
and API revenue before that date is not included. Days and months are cut at UTC midnight.

## Database update

`supabase/migrations/20270101000001_used_payments_amounts.sql` (mirrored as `drizzle/migrations/0005_...`) adds the
two ledger columns. It is additive. The app writes them after claiming a payment and never depends on them, so a
payment works whether or not the migration has run; until it runs, the admin monitor shows a note that agent, boost
and API revenue is unavailable.
