/**
 * The one list of listing categories, shared by the listing form, the server that
 * saves listings, the filters and the paid API.
 *
 * Before this file the form offered names the server rejected after the user had paid
 * (for example "Exchange" vs "Exchanges"), so the form and the server can no longer drift.
 */

/** Categories offered when creating or editing a listing (order = display order). */
export const LISTING_CATEGORIES = [
  "AI & Agentic Platforms",
  "Bridge Apps",
  "Bridge SDKs",
  "DeFi Apps",
  "Digital Wallets",
  "Due Diligence & Advisory",
  "Exchange",
  "Financial Services",
  "Gaming",
  "Infrastructure & DevTools",
  "Lending & Credit",
  "Merchant / Retail",
  "On / Off Ramp",
  "Payments",
  "Payroll & Accounting",
  "Real Estate",
  "Remittances",
  "Staking & Yield",
  "Stablecoin Protocol",
  "Travel",
] as const;

/** Names already stored on existing listings. Accepted when saving, not offered for new listings. */
export const LEGACY_CATEGORIES = [
  "AI Agents",
  "AI Agents & Automation",
  "Custody",
  "Analytics",
  "DeFi",
  "Ecommerce",
  "Exchanges",
  "Fintechs",
  "Infrastructure Providers",
  "Market Makers",
  "Marketplaces",
  "Neobanks",
  "OTC Desks",
  "Onramp",
  "Offramp",
  "PR & Communications",
  "Security",
  "Stablecoin Issuers",
] as const;

/** Labels that mark a listing as an AI agent (the paid API and the website use the same two). */
export const AGENT_CATEGORY_LABELS = ["AI Agents", "AI Agents & Automation"];

/** Capability tags added to agent listings, for example "AI: payments". */
const AI_TAG_RE = /^AI: [A-Za-z0-9][A-Za-z0-9 _-]{0,23}$/;

const ALLOWED = new Set<string>([...LISTING_CATEGORIES, ...LEGACY_CATEGORIES]);

export const isAiCapabilityTag = (c: string): boolean => AI_TAG_RE.test(c);

export const isAllowedCategory = (c: string): boolean => ALLOWED.has(c) || isAiCapabilityTag(c);

/** Categories in the list that the server would refuse. */
export const unknownCategories = (cats: readonly string[]): string[] => cats.filter((c) => !isAllowedCategory(c));

/** Most categories one listing can carry (an agent has "AI Agents" plus up to 5 capability tags). */
export const MAX_LISTING_CATEGORIES = 8;
