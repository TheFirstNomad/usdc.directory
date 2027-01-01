import { useState } from "react";
import { Loader2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  clearPendingPayment, loadPendingPayment, persistListing, SaveError, type PendingPayment,
} from "@/lib/listingApi";

interface Props {
  type: PendingPayment["type"];
  onSaved: (txHash: string) => void;
  /** For updates: only show a pending payment that belongs to this listing. */
  partnerId?: string;
}

/**
 * Shown when a payment was confirmed on-chain but the listing was not saved
 * (for example the page was refreshed). Lets the user finish without paying again.
 */
const PendingPaymentBanner = ({ type, onSaved, partnerId }: Props) => {
  const { toast } = useToast();
  const [pending, setPending] = useState<PendingPayment | null>(() => {
    const p = loadPendingPayment();
    if (!p || p.type !== type) return null;
    if (partnerId && p.submissionData["partner_id"] !== partnerId) return null;
    return p;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!pending) return null;

  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await persistListing(pending.type, pending.txHash, pending.wallet, pending.submissionData, pending.chain);
      clearPendingPayment();
      setPending(null);
      toast({ title: "Listing saved!", description: "No second payment was needed." });
      onSaved(pending.txHash);
    } catch (err: unknown) {
      if (err instanceof SaveError && err.isValidation) {
        setError(`${err.message}. The details saved with this payment were refused. Fill in the form again with the corrected detail; on the payment step you can save with this payment and pay nothing more.`);
      } else {
        setError(err instanceof Error ? err.message : "Could not save the listing");
      }
    } finally {
      setBusy(false);
    }
  };

  const dismiss = () => {
    clearPendingPayment();
    setPending(null);
  };

  return (
    <div className="max-w-xl mx-auto w-full px-6 pt-6" role="status">
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
        <div className="flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" aria-hidden="true" />
          <p className="text-sm text-foreground">
            A payment you made earlier was confirmed on-chain, but the listing was not saved. You do not need to pay again.
          </p>
        </div>
        <p className="text-xs font-mono text-muted-foreground break-all">Tx: {pending.txHash}</p>
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button size="sm" onClick={finish} disabled={busy}>
            {busy ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving…</> : "Finish saving my listing"}
          </Button>
          <Button size="sm" variant="outline" onClick={dismiss} disabled={busy}>Dismiss</Button>
        </div>
      </div>
    </div>
  );
};

export default PendingPaymentBanner;
