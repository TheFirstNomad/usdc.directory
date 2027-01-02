import { useState, useEffect } from "react";
import { Link } from "@/lib/router-compat";
import { useAppKitAccount } from "@reown/appkit/react";
import { useAppKit } from "@reown/appkit/react";
import SEO from "@/components/SEO";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Wallet, Pencil, ExternalLink, Plus, Zap } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { FEE_BOOST_USDC } from "@/lib/listingFees";
import PaymentExplainer from "@/components/PaymentExplainer";
import { useUsdcTransfer } from "@/hooks/useUsdcTransfer";
import { useOwnerListings, type OwnedListing, type OwnerProof } from "@/hooks/useOwnerListings";
import { hasFreeFeaturedSlot, MAX_FEATURED_SLOTS } from "@/lib/featuredSlots";

type ListingItem = OwnedListing;

const UNAPPLIED_BOOST_KEY = "usdcdir:unapplied-boost";
const readUnapplied = (): { listingId: string; txHash: string } | null => {
  try { const v = JSON.parse(sessionStorage.getItem(UNAPPLIED_BOOST_KEY) ?? "null"); return v?.listingId && v?.txHash ? v : null; } catch { return null; }
};
const writeUnapplied = (v: { listingId: string; txHash: string } | null) => {
  try { if (v) sessionStorage.setItem(UNAPPLIED_BOOST_KEY, JSON.stringify(v)); else sessionStorage.removeItem(UNAPPLIED_BOOST_KEY); } catch { /* storage unavailable */ }
};

const MyListings = () => {
  const { address, isConnected, isEvm, status, listings, error: listError, load, setListings, getOwnerProof, forgetOwnerProof } = useOwnerListings();
  const sendUsdc = useUsdcTransfer();
  const { open } = useAppKit();
  const [boosting, setBoosting] = useState<string | null>(null);
  // A boost payment that was sent on-chain but not applied yet. Kept for this browser tab, so a
  // refresh cannot lose it, and reused instead of charging again.
  const [unappliedBoost, setUnappliedBoostState] = useState<{ listingId: string; txHash: string } | null>(() => readUnapplied());
  const setUnappliedBoost = (v: { listingId: string; txHash: string } | null) => { writeUnapplied(v); setUnappliedBoostState(v); };
  const loading = status === "loading" || status === "signing";

  const applyBoost = async (listing: ListingItem, txHash: string, proof: OwnerProof) => {
    const res = await fetch("/api/boost-listing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partner_id: listing.id,
        wallet_address: address!.toLowerCase(),
        payment_tx: txHash,
        chain: "arc",
        message: proof.message,
        signature: proof.signature,
      }),
    });
    // Non-2xx replies carry the server's message in the response body.
    const data = (await res.json().catch(() => ({}))) as { error?: string; boosted_until?: string };
    if (res.status === 401) forgetOwnerProof(); // the retry signs again
    if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
    setUnappliedBoost(null);
    toast({ title: "Boosted!", description: `${listing.name} featured for 30 days.` });
    setListings((prev) =>
      prev.map((l) => (l.id === listing.id ? { ...l, boosted_until: data.boosted_until ?? null } : l)),
    );
  };

  const handleBoost = async (listing: ListingItem) => {
    if (!address) {
      toast({ title: "Connect your wallet first", variant: "destructive" });
      return;
    }
    setBoosting(listing.id);
    // Reuse a payment that was already sent for this listing instead of charging again.
    let txHash = unappliedBoost?.listingId === listing.id ? unappliedBoost.txHash : null;
    try {
      // The server applies a boost only for the wallet that paid, so sign in before any money moves.
      const proof = await getOwnerProof();
      if (!txHash) {
        // Never charge 25 USDC for a slot that is not there: the server would refuse the boost after the payment.
        if (!(await hasFreeFeaturedSlot(listing.id))) {
          toast({
            title: "No featured slot free right now",
            description: `All ${MAX_FEATURED_SLOTS} carousel slots are taken. You were not charged. Try again later.`,
            variant: "destructive",
          });
          return;
        }
        txHash = await sendUsdc({
          account: address,
          chainId: 5042,
          amountUsdc: String(FEE_BOOST_USDC),
          // Store the hash the moment the wallet sends it, before waiting for confirmation.
          onBroadcast: (hash) => setUnappliedBoost({ listingId: listing.id, txHash: hash }),
        });
      }
      await applyBoost(listing, txHash, proof);
    } catch (err) {
      console.error("Boost failed:", err);
      const msg = err instanceof Error ? err.message : "Try again";
      toast({
        title: txHash ? "Payment sent, boost not applied yet" : "Boost failed",
        description: txHash ? `${msg}. Tap "Retry boost" to apply it; you will not be charged twice. Tx: ${txHash}` : msg,
        variant: "destructive",
      });
    } finally {
      setBoosting(null);
    }
  };

  if (!isConnected) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <SEO title="My Listings" description="Manage your USDC Directory listings" path="/my-listings" />
        <Header />
        <main className="flex-1 flex items-center justify-center px-6 py-20">
          <div className="max-w-md text-center">
            <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
              <Wallet className="h-10 w-10 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground mb-3">Connect Your Wallet</h1>
            <p className="text-muted-foreground mb-6">
              Connect your wallet to view and manage your business listings.
            </p>
            <Button
              onClick={() => open()}
              className="bg-gradient-to-r from-primary to-[hsl(275,80%,55%)] text-primary-foreground font-semibold px-8 py-3 rounded-xl"
            >
              <Wallet className="h-5 w-5 mr-2" /> Connect
            </Button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEO title="My Listings" description="Manage your USDC Directory listings" path="/my-listings" />
      <Header />

      <section className="bg-gradient-to-b from-primary/5 to-background py-14 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3">My Listings</h1>
          <p className="text-muted-foreground text-base">Manage your business listings on USDC Directory</p>
        </div>
      </section>

      <main className="flex-1 max-w-3xl mx-auto w-full px-6 py-10">
        <PaymentExplainer compact className="mb-6" />
        {status === "unsupported" ? (
          <div className="text-center py-16 max-w-md mx-auto">
            <p className="text-lg font-semibold text-foreground mb-2">This wallet type cannot sign in here yet</p>
            <p className="text-muted-foreground text-sm">
              My Listings and Boost work with Ethereum-style wallets (MetaMask, Rabby, Coinbase Wallet, Trust and similar).
              Listings paid from Solana, Sui or Near can still be edited from their own page (the page at /edit/listing-id) with the wallet that paid.
            </p>
          </div>
        ) : (status === "idle" || status === "error") && listings.length === 0 ? (
          <div className="text-center py-16 max-w-md mx-auto space-y-4">
            <p className="text-lg font-semibold text-foreground">Show my listings</p>
            <p className="text-muted-foreground text-sm">
              Sign a short message to prove this wallet is yours. It sends no funds and approves nothing.
            </p>
            {listError && <p role="alert" className="text-sm text-destructive">{listError}</p>}
            <Button onClick={() => void load({ interactive: true })}
              className="bg-gradient-to-r from-primary to-[hsl(275,80%,55%)] text-primary-foreground font-semibold px-8 py-3 rounded-xl">
              <Wallet className="h-5 w-5 mr-2" /> Sign to show my listings
            </Button>
          </div>
        ) : loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 w-full rounded-2xl" />)}
          </div>
        ) : listings.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-lg font-semibold text-foreground mb-2">No listings yet</p>
            <p className="text-muted-foreground mb-6">Get started by listing your first business!</p>
            <Link to="/submit">
              <Button className="bg-gradient-to-r from-primary to-[hsl(275,80%,55%)] text-primary-foreground font-semibold px-8 py-3 rounded-xl">
                <Plus className="h-5 w-5 mr-2" /> List Your Business
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {listings.map((listing) => (
              <div key={listing.id} className="bg-card border border-border rounded-2xl p-6 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-2xl">
                    {listing.logo_url ? (
                      <img src={listing.logo_url} alt={listing.name} className="w-10 h-10 rounded-lg object-cover" />
                    ) : (listing.logo_emoji || "🏢")}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-semibold text-foreground truncate">
                      {listing.name}
                      {(listing.categories?.includes("AI Agents") || listing.categories?.includes("AI Agents & Automation")) && (
                        <span className="ml-2 text-[10px] bg-cyan-500/10 text-cyan-400 px-2 py-0.5 rounded-full">🤖 AI Agent</span>
                      )}
                      {listing.boosted_until && new Date(listing.boosted_until).getTime() > Date.now() && (
                        <span className="ml-2 text-[10px] bg-amber-400/15 text-amber-500 px-2 py-0.5 rounded-full">⚡ Boosted</span>
                      )}
                    </h2>
                    <p className="text-sm text-muted-foreground truncate">{listing.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      {listing.categories.slice(0, 3).map((cat) => (
                        <span key={cat} className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">{cat}</span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {!(listing.boosted_until && new Date(listing.boosted_until).getTime() > Date.now()) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleBoost(listing)}
                      disabled={boosting === listing.id}
                      className="border-amber-400/40 text-amber-500 hover:bg-amber-400/10 hover:text-amber-500"
                      aria-label={`Boost ${listing.name} for ${FEE_BOOST_USDC} USDC`}
                    >
                      <Zap className="h-4 w-4 mr-1" />
                      {boosting === listing.id ? "Boosting…" : unappliedBoost?.listingId === listing.id ? "Retry boost" : `Boost ${FEE_BOOST_USDC} USDC`}
                    </Button>
                  )}
                  <Link to={`/merchant/${listing.id}`} aria-label={`View ${listing.name}`}>
                    <Button variant="outline" size="sm" aria-label={`View ${listing.name}`}><ExternalLink className="h-4 w-4" /></Button>
                  </Link>
                  <Link to={`/edit/${listing.id}`} aria-label={`Edit ${listing.name}`}>
                    <Button variant="outline" size="sm" aria-label={`Edit ${listing.name}`}><Pencil className="h-4 w-4" /></Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default MyListings;
