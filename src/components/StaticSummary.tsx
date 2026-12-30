import { summaryFor } from "@/lib/page-summary";
import type { MerchantMeta } from "@/lib/merchant-meta";

/** Visually hidden page text for crawlers; shown inside the loading shell (see AppBootstrap). */
const StaticSummary = ({
  pathname,
  merchant,
}: {
  pathname: string;
  merchant?: MerchantMeta | null;
}) => {
  const s = summaryFor(pathname, merchant);
  if (!s) return null;
  return (
    <div data-ssr-summary className="sr-only">
      <h1>{s.heading}</h1>
      {s.paragraphs.map((p) => (
        <p key={p}>{p}</p>
      ))}
      {s.links && (
        <ul>
          {s.links.map((l) => (
            <li key={l.href}>
              <a href={l.href}>{l.label}</a>
            </li>
          ))}
        </ul>
      )}
      <p>
        USDC Directory is an independent directory, not affiliated with Circle.
      </p>
    </div>
  );
};

export default StaticSummary;
