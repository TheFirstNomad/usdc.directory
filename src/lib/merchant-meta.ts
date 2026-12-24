import { cleanText, safeHttpUrl } from "../../supabase/functions/_shared/input-safety";
import { seoHead } from "@/lib/seo-head";

/** The few public listing fields the page head needs. */
export interface MerchantMeta {
  id: string;
  name: string;
  description: string;
  website: string | null;
  categories: string[];
  region: string | null;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads one public listing for the page head. Never throws: on any problem the
 * page falls back to the site-wide head and loads its data in the browser as before.
 */
export async function fetchMerchantMeta(id: string): Promise<MerchantMeta | null> {
  if (!UUID_RE.test(id)) return null;
  const base = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) return null;
  try {
    const res = await fetch(
      `${base}/rest/v1/partners_public?id=eq.${id}&select=id,name,description,website,categories,region&limit=1`,
      { headers: { apikey: key, authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(4000) },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id: string;
      name: string | null;
      description: string | null;
      website: string | null;
      categories: string[] | null;
      region: string | null;
    }>;
    const r = rows[0];
    if (!r) return null;
    const name = cleanText(r.name ?? "", 120);
    if (!name) return null;
    return {
      id: r.id,
      name,
      description: cleanText(r.description ?? "", 500),
      website: r.website ? safeHttpUrl(r.website, 255) : null,
      categories: (r.categories ?? []).map((c) => cleanText(c, 60)).filter(Boolean).slice(0, 8),
      region: r.region ? cleanText(r.region, 60) : null,
    };
  } catch {
    return null;
  }
}

/** Same title and description rules as src/pages/MerchantDetail.tsx. */
export function merchantHead(id: string, m: MerchantMeta | null | undefined) {
  if (!m) return seoHead({ path: `/merchant/${id}` });
  const primaryCategory = m.categories[0];
  const title = `${m.name} accepts USDC${primaryCategory ? ` – ${primaryCategory}` : ""}${m.region ? ` in ${m.region}` : ""}`;
  const raw = `${m.name} accepts USDC payments${m.region ? ` (${m.region})` : ""}. ${m.description}`
    .replace(/\s+/g, " ")
    .trim();
  const description = raw.length > 155 ? `${raw.slice(0, 152).trimEnd()}...` : raw;
  return seoHead({
    title,
    description,
    path: `/merchant/${id}`,
    image: `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/og-agent?id=${id}`,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: m.name,
      description: m.description,
      ...(m.website ? { url: m.website } : {}),
      ...(m.region ? { areaServed: m.region } : {}),
      knowsAbout: m.categories,
      paymentAccepted: "USDC",
    },
  });
}
