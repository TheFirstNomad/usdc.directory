import { safeHttpUrl } from "@/lib/safeUrl";
import { unknownCategories } from "@/lib/categories";

/**
 * Field limits for listing forms. These mirror the server-side validation in
 * supabase/functions/submit-listing so a user can never pay for a listing the
 * server will then reject.
 */
export const LISTING_LIMITS = {
  name: 80,
  description: 500,
  website: 200,
  email: 255,
  categories: 5,
} as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ListingFormFields {
  company_name?: string;
  description: string;
  website?: string;
  contact_email?: string;
  categories: string[];
}

/** Returns a user-facing error message, or null when the fields are acceptable. */
export function validateListingFields(
  f: ListingFormFields,
  opts: { requireName?: boolean; requireWebsite?: boolean; maxCategories?: number } = {},
): string | null {
  const { requireName = true, requireWebsite = false, maxCategories = LISTING_LIMITS.categories } = opts;
  const name = (f.company_name ?? "").trim();
  const description = f.description.trim();

  if (requireName && !name) return "Please enter a business name";
  if (name.length > LISTING_LIMITS.name) return `Business name must be ${LISTING_LIMITS.name} characters or fewer`;
  if (!description) return "Please add a description";
  if (description.length > LISTING_LIMITS.description) return `Description must be ${LISTING_LIMITS.description} characters or fewer`;

  const website = (f.website ?? "").trim();
  if (requireWebsite && !website) return "Please enter your website";
  if (website && !safeHttpUrl(website, LISTING_LIMITS.website)) return "Website must be a valid http(s) address";

  const email = (f.contact_email ?? "").trim();
  if (email && (email.length > LISTING_LIMITS.email || !EMAIL_RE.test(email))) return "Contact email looks invalid";

  if (f.categories.length === 0) return "Please select at least one category";
  if (f.categories.length > maxCategories) return `Choose at most ${maxCategories} categories`;
  // Same list the server uses, so a listing is never paid for and then refused for its category.
  const unknown = unknownCategories(f.categories);
  if (unknown.length) return `"${unknown[0]}" is not an accepted category. Please choose another.`;
  return null;
}
