# Runbook — search indexing and marketing tags

The shop can be crawled. Ranking still needs a live catalogue, one canonical host, and webmaster accounts. This is operations, not legal advice.

## What the site already exposes

- `https://hijabigift.com/robots.txt` allows the shop and blocks admin, staff, account, cart, checkout, and order pages.
- `https://hijabigift.com/sitemap.xml` lists public pages, categories, collections, and every published product page.
- Public pages send a canonical URL on `NEXT_PUBLIC_SITE_URL`.
- Product pages include Product and Breadcrumb JSON-LD. Home includes ClothingStore and WebSite search markup.

Brave Search has no Search Console and no sitemap upload. Keep Googlebot able to crawl; Brave follows that. Submit key URLs at [search.brave.com/submit-url](https://search.brave.com/submit-url) if a page is missing. DuckDuckGo largely follows Bing.

## After each production deploy

1. Confirm `NEXT_PUBLIC_SITE_URL=https://hijabigift.com`.
2. Redirect `www.hijabigift.com` to the apex host. Serving both as 200 splits ranking signals. Pull, then run `scripts/deploy.sh` so the Next redirect and `infra/Caddyfile` both go live.
3. Open `/robots.txt` and `/sitemap.xml`. Product URLs should appear once pieces are published.
4. Google Search Console: add the apex property, paste the HTML tag into `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, rebuild web, then submit the sitemap.
5. Bing Webmaster Tools: verify with `NEXT_PUBLIC_BING_SITE_VERIFICATION`, then submit the same sitemap. Bing can import from Search Console.
6. Optional: IndexNow later, if Bing crawl speed matters. Not required for launch.

## Marketing tags

Leave these empty until the accounts exist:

- `NEXT_PUBLIC_GA_MEASUREMENT_ID` — Google Analytics 4
- `NEXT_PUBLIC_META_PIXEL_ID` — Meta / Instagram ads
- `NEXT_PUBLIC_TIKTOK_PIXEL_ID` — TikTok ads

Tags load only after the shopper taps Accept on the cookie banner. Essential only and Reject keep them off.

Admin marketing calendar remains a publishing plan. It does not post to Instagram or TikTok.
