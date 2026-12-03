# Google Search Console deep scan: findings and fixes

## What the scan found
- Homepage and top listing page: **indexed, no crawl errors**. Google picks the right main address.
- Last 28 days: 2,072 search views (up from 1,322), 10 clicks. Only about 0.5% of searchers click.
- **No sitemap is submitted** to Google. Google finds pages only by following links.
- The sitemap lists 2 pages that don't exist (`/acquire`, `/license`). They show a blank "not found" page.
- Pages that don't exist still tell Google "OK", so Google may index empty pages.
- The default search description says "List your business for 3 USDC". The real price is 1 USDC.
- Listing pages get most search views (one has 1,096) but almost no clicks, so their search titles and descriptions are weak.

## Fixes
1. Remove `/acquire` and `/license` from the sitemap (the file and the tool that makes it).
2. Correct the default description to the real 1 USDC price.
3. Mark the "not found" page as "do not index" so Google drops empty pages.
4. Improve listing page search titles and descriptions: business name, category, city/country, "accepts USDC".
5. Add a short listing summary card for Google (business name, address, website) on listing pages.
6. After you publish, submit `https://usdc.directory/sitemap.xml` to Google Search Console and check its status.

## Technical details
- `public/sitemap.xml` and `supabase/functions/sitemap/index.ts`: drop the two missing routes; redeploy the function.
- `src/components/SEO.tsx`: fix price text; add `noindex` prop used by `NotFound`.
- `src/pages/MerchantDetail.tsx`: title `"{name} – Accepts USDC | {category} in {city}"`, description of up to 155 characters, LocalBusiness/Organization JSON-LD.
- After publishing: `PUT /webmasters/v3/sites/{site}/sitemaps/{sitemap}`, then GET to confirm.
- Not changed: robots rules, main addresses, page content.
