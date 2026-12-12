import { INDEPENDENCE_NOTICE } from "@/lib/independence";
import { cn } from "@/lib/utils";

const IndependenceNotice = ({ className }: { className?: string }) => (
  <p className={cn("text-xs text-muted-foreground leading-relaxed", className)}>
    {INDEPENDENCE_NOTICE}
  </p>
);

export default IndependenceNotice;
