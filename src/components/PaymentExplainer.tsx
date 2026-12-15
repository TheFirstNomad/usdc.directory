import { ShieldCheck } from "lucide-react";
import { EVM_TREASURY } from "@/lib/multichainPayments";
import { cn } from "@/lib/utils";

interface PaymentExplainerProps {
  className?: string;
  /** Shorter version for use right above a wallet button. */
  compact?: boolean;
}

/** Plain-language statement of what a payment on this site does, shown before wallet prompts. */
const PaymentExplainer = ({ className, compact = false }: PaymentExplainerProps) => (
  <aside
    aria-label="How payments work"
    data-testid="payment-explainer"
    className={cn("rounded-xl border border-primary/25 bg-primary/5 p-4 text-left", className)}
  >
    <div className="flex items-center gap-2 mb-2">
      <ShieldCheck className="h-4 w-4 text-primary shrink-0" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-foreground">How payments work</h3>
    </div>
    <ul className="space-y-1 text-xs text-muted-foreground list-disc pl-5">
      <li>Each fee is one plain USDC transfer from your wallet to the directory treasury.</li>
      <li>No token approvals, no unlimited spending, and no signature that can move funds.</li>
      {!compact && <li>Your wallet shows the exact amount and recipient before you confirm.</li>}
      <li>
        Treasury (EVM chains): <code className="font-mono break-all text-foreground">{EVM_TREASURY}</code>
      </li>
    </ul>
    <p className="mt-2 text-xs">
      <a href="/fees" className="text-primary underline">Fees, recipients and refunds</a>
    </p>
  </aside>
);

export default PaymentExplainer;
