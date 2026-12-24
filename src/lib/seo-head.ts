/**
 * Server-rendered page head (title, description, canonical, social tags, JSON-LD).
 * Mirrors src/components/SEO.tsx so crawlers that do not run scripts get the same
 * tags the app sets in the browser.
 */

export const SITE_URL = "https://usdc.directory";
export const SITE_NAME = "USDC Directory";
export const BRAND_ASSET_VERSION = "20261005";
export const DEFAULT_BRAND_IMAGE = `${SITE_URL}/usdc-logo.png?v=${BRAND_ASSET_VERSION}`;
export const DEFAULT_TITLE = "USDC Directory: Merchants & Services Accepting USDC";
export const DEFAULT_DESCRIPTION =
  "Discover trusted merchants, B2B services, and AI-driven platforms accepting USDC worldwide. List your business for 3 USDC.";

type JsonLd = Record<string, unknown>;

export interface SeoHeadInput {
  title?: string;
  description?: string;
  path?: string;
  type?: string;
  image?: string;
  jsonLd?: JsonLd | JsonLd[];
  noindex?: boolean;
}

const HOME_JSON_LD: JsonLd[] = [
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    description: DEFAULT_DESCRIPTION,
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: SITE_URL,
    description:
      "The #1 directory for the global USDC economy, connecting merchants, B2B services, and AI-driven platforms.",
    disambiguatingDescription:
      "Independent community directory. Not affiliated with, endorsed by or operated by Circle.",
    logo: DEFAULT_BRAND_IMAGE,
  },
];

export function seoHead({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "/",
  type = "website",
  image,
  jsonLd,
  noindex = false,
}: SeoHeadInput = {}) {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
  const url = `${SITE_URL}${path}`;
  const ogImage = image || DEFAULT_BRAND_IMAGE;
  const custom = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];
  const allJsonLd = [...(path === "/" ? HOME_JSON_LD : []), ...custom];

  return {
    meta: [
      { title: fullTitle },
      { name: "description", content: description },
      ...(noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
      { property: "og:title", content: fullTitle },
      { property: "og:description", content: description },
      { property: "og:type", content: type },
      { property: "og:url", content: url },
      { property: "og:image", content: ogImage },
      { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: fullTitle },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: ogImage },
    ],
    links: noindex ? [] : [{ rel: "canonical", href: url }],
    scripts: allJsonLd.map((schema) => ({
      type: "application/ld+json",
      // "<" is escaped so listing text can never close the script tag.
      children: JSON.stringify(schema).replace(/</g, "\\u003c"),
    })),
  };
}
