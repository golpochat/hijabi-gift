# Hijabi Gift capability register

Reviewed **30 Dec 2026** against current code, docs, and the live shop at `https://hijabigift.com`.

This is the running record of what the business system has, what is partial, and what should come next. It covers design, layout, UI, features, PWA, apps, plans, AI, ops, and later development. It does not replace solicitor, accountant, or Revenue advice.

Companion canvas: product capability register in the Cursor canvases folder.

The older engineering snapshot [`enterprise-readiness.md`](enterprise-readiness.md) is dated **8 Sep 2026** and is stale on email verify, cookie consent storage, catalog cursors, Redis rate limits, audit UI, and the finance books.

## Verdict

The **buy path works**: catalogue, PDP, reserved bag, Ireland checkout, Stripe, guest or account, receipts, returns request. Web, WhatsApp, and the app reserve warehouse stock. The till sells `dublin_shop` stock after a warehouse transfer. Staff can look up a till or web ticket, mark a counter collection collected, restock, and refund.

The **shop is not yet a finished Irish modest-wear brand site**. Live `/shop` currently shows “Nothing in this edit yet”. The live API returns no categories and no published products. The real range is still being purchased, so the live catalogue stays empty until those pieces arrive. Then create categories, import unpublished, photograph, receive, enter landed cost, and publish.

POS multi-location, CRM, gifting, fit help, remaining webmaster submit, and any in-product AI are still behind the commerce core. Production at `9c34309` has the customer/till PWA split, Delivery and FAQ, full sitemap, camera scan, stocktake, product CSV, the www-to-apex redirect, admin finance books, and a deploy ready check that waits for the API without printing restart errors. The Google Search Console verification file is live. Sitemap submit, Bing, backups, and the real catalogue are still open. Scan screens use the phone or tablet camera as well as a USB scanner. App Store and Play listing still need Apple and Google accounts.

| Status | Meaning |
| --- | --- |
| Exists | Usable in the current product |
| Partial | Present, but incomplete for this business |
| Missing | No real model, UI, or sending path |
| Ops | Code can wait; hosting, legal, or live data is the blocker |

## What the business is

Dublin sole-trader modest-wear shop. One inventory ledger: `available = onHand - reserved`. Channels: website, WhatsApp, till, Expo app. Ireland delivery and Dublin collection. Year-1 plan: 2,810 units. See [`../product/blueprint.md`](../product/blueprint.md), [`../business/procurement-calendar.md`](../business/procurement-calendar.md), [`../business/financial-assumptions.md`](../business/financial-assumptions.md).

Non-goals stay: marketplace, GraphQL, Stripe Connect, native social posting APIs.

## Live production snapshot

| Check | Result on 30 Dec 2026 after `9c34309` |
| --- | --- |
| Storefront HTTPS | Live. Health ready, database and redis up |
| Shop listing | Empty on purpose: no published in-stock pieces while purchasing continues |
| Catalogue API | `/api/v1/catalog/products` returns no items. `/api/v1/catalog/categories` returns `[]` |
| Finance screens | Live in admin. Costs and Shipments stay empty until SKUs and inbound shipments exist. Expenses can be recorded now |
| PWA manifest | Shop PWA at `/manifest.webmanifest`, `start_url` `/`. Till is `/till.webmanifest`, `start_url` `/staff/pos` |
| Sitemap / robots / Delivery | Live. Sitemap lists public pages including `/delivery` and `/legal/business`. No product URLs until pieces are published |
| www vs apex | `https://www.hijabigift.com/shop` 301s to `https://hijabigift.com/shop` |
| Google verification file | Live at `/google56e54ec8ef79e936.html` |
| Manifest / SW / icons | Served |
| Deploy ready check | `scripts/deploy.sh` waits for the API and does not print restart connection errors |

Until products are published with stock, design and merchandising work will not show on the live shop. Do not seed production. Do not copy the local demo catalogue or local cost reviews onto the VPS.

## 1. Design, layout, and UI

### Exists

- Brand: Hijabi Gift, purple/lilac palette, Cormorant Garamond + Source Sans 3.
- Storefront chrome: sticky header, skip link, footer, cookie banner, mini-cart dock, mobile menu. Header has search from tablet width, a wishlist link, account, and Contact.
- Home uses `/brand/hero-home.jpg` as a campaign hero.
- Pages: home, shop, category shop, PDP, collections, bag, checkout, order tracker, about, contact, size guide, legal set, auth, `/user` account.
- Customer `/user` stays in shop chrome, with pill account nav, shop-style cards, and the bag dock. Mini-cart is a dialog. Shopper copy says bag. Empty bag matches the mini-bag. Loading uses skeletons. Focus rings and muted lilac contrast were raised.
- PDP: gallery, zoom, swipe, colour images, optional video, size chart copy, wishlist, share, reviews. Sale price when `compareAt` is higher than the price. Stock copy is “in Dublin”; SKU stays on the till and admin.
- Cart lines link to the PDP. Wishlist add-to-bag asks size and colour when more than one variant is in stock.
- Shop “More pieces” appends the next page. Collection pages use the same filters and pagination as shop.
- Consoles: Super admin, Admin, Staff. Shared dashboard shell, tables with mobile cards. Ops buttons stay `rounded-lg`.

### Partial

- Admin and staff consoles keep the ops visual system. The storefront and customer account use pills.

### Missing for this brand

- Lookbook / journal / “how to wear”
- Kids landing
- Social links in the footer
- Mega-nav by hijab, abaya, jilbab, prayer

### UI fixes done 24 Dec 2026

- Cart lines link to the PDP
- Wishlist “Add to bag” asks size and colour
- Tiles and PDP show `compareAt` when it is higher than the price. Admin can set Compare-at EUR.
- Shop “More pieces” appends
- Collection pages use the same filters and pagination as shop
- Shoppers no longer see SKU on the PDP
- Sold-out colour chips are disabled, same as sizes
- Home campaign hero, header wishlist, tablet search, bag naming, empty bag, skeletons, focus rings, muted contrast, mini-bag dialog
- Customer account stays in shop chrome with shop-style wishlist, orders, profile, addresses, and privacy

## 2. Storefront commerce features

| Capability | Status | Notes |
| --- | --- | --- |
| Catalogue, PDP, bag, 15-minute reserve | Exists | |
| Guest checkout, Eircode, 26 counties | Exists | |
| Delivery + Dublin collection | Exists | `/delivery` covers rates, 2–5 working days, and collection by appointment. No walk-in timetable or map |
| Stripe card checkout | Exists | Public web is card-only |
| Promo codes | Exists | Checkout only |
| Gift note | Exists | Web checkout |
| Coming soon / paid pre-order / notify | Exists | WhatsApp still refuses coming-soon |
| Size guide, cm/in, adult/kids charts | Exists | Garment measures, not a body-size finder |
| Reviews, purchase-gated, moderated | Partial | No photos, dates, or tile stars |
| Wishlist | Partial | Login required. Multi-variant pieces ask size and colour before add-to-bag |
| Shop filters | Partial | Category, size, colour, occasion, audience, in-stock, search, and sort on shop and collections. More pieces appends. No fabric or price-range filter |
| Related / complete the look / recently viewed | Partial | PDP shows more pieces in the same category and audience. Recently viewed stays on this device and appears on the PDP and home. Complete the look is still later |
| Back-in-stock for live sold-out SKUs | Missing | Coming-soon notify only |
| Gift wrap, hide prices, gift cards | Missing | |
| Loyalty / referrals | Missing | |
| Newsletter capture on the shop | Missing | Opt-in lives on profile |
| Ireland-only shipping | Exists | By design for launch |

## 3. Account, support, retention

| Capability | Status | Notes |
| --- | --- | --- |
| Register, verify email, login, reset, optional MFA | Exists | |
| Orders, addresses, profile, GDPR export/delete | Exists | |
| Marketing + WhatsApp opt-in | Exists | On profile; compliance checklist still open |
| Contact form | Exists | |
| Find order | Exists | Footer `/order/find` opens the find form on the order route when no token is present |
| FAQ, live chat, phone, WhatsApp click-to-chat | Partial | `/delivery` has the FAQ. Click-to-chat appears only after `NEXT_PUBLIC_WHATSAPP_E164` is set. No public phone or live chat |
| Returns | Partial | Customer refund request, staff walk-in desk, restock, and refund exist. An exchange is a return plus a new sale. No automated exchange engine |

## 4. Admin, staff, POS, supply

### Exists

- Merchandising: products, **categories**, collections, size charts, photos/video, labels
- Product CSV: export and import styles, or SKUs with size and colour. Style rows may include up to five optional photo URLs. Photos can also be added later on Photos. Stock quantities stay on Receive and Inventory
- Inventory adjust/transfer/bins, camera or wedge scan. Camera scan works on staff and admin till, inventory, pack, receive, movements, and stocktake, including iPad Safari and Windows Chrome
- Stock movement history on `/admin/movements` and `/staff/movements`
- Stocktake on `/admin/stocktake` and `/staff/stocktake`: one location, scan or type counts, blank SKUs stay untouched, post writes `ADJUST`. Count cannot go below reserved stock
- Orders, pack station, An Post-style ship fields
- Returns queue, refunds list, review moderation, coupons
- Staff returns desk: ticket lookup, mark till collection collected, walk-in return, restock, refund. Till returns go back to `dublin_shop`; web, WhatsApp, and app returns go to warehouse
- Checkout settings, locations
- Suppliers, POs, partial receive, scan-to-receive, restock suggestions, procurement calendar. Staff receive from `/staff/receive` after admin adds inbound tracking
- Marketing calendar, WhatsApp inbox + opted-in broadcast
- Analytics overview + CSV
- Finance books on `/admin/finance`: profit report and CSV, expenses, landed cost, shipment freight/duty/clearance, coupon margin warning. See [`../runbooks/finance.md`](../runbooks/finance.md)
- Audit log UI
- Till: cash or Stripe Checkout card, Epson ESC/POS, reprint, scan. Camera scan uses the device camera; a USB or Bluetooth scanner still types into the box
- Till availability, reserve, commit, refund restock, and return restock use `dublin_shop` after a warehouse transfer. Web, WhatsApp, and the app keep warehouse.
- RBAC with one console per role; hidden super-admin

### Partial

- Square webhook logs events and does not take sales; card-present terminal is unused
- Customers: read-only, newest 200, no notes/tags/LTV, walk-in POS tickets not merged
- Orders/reviews/refunds lists cap at 200 with no pagination
- PO receive still lands on warehouse; till stock needs a transfer after goods-in
- Restock suggestions filter warehouse only
- Staff can refund own till sales from the returns desk; exchange is still a return plus a new sale
- Low-stock threshold in UI is hardcoded free ≤ 5, not `reorderPoint`
- WhatsApp inbox shows last 40 threads
- Finance: Costs lists only published active SKUs. Local cost reviews from 29 Dec 2026 were not copied to the VPS. Live Costs and Shipments stay empty until the real range is imported. Checkout still takes payment while a live SKU lacks a reviewed landed cost

### Missing for a Dublin shop + online

- Cash-up, float, Z-report, till close, cash-drawer kick (later / optional while the shop opens occasionally)
- Hold/park sale, split tender
- Inventory CSV
- Staff roster / clock-in
- Supplier portal
- Gift cards / store credit
- Per-store reporting if a second shop opens

## 5. PWA

| Item | Status | Notes |
| --- | --- | --- |
| Manifest, icons, maskable, standalone, HTTPS | Exists | |
| Service worker register | Exists | |
| Customer shopping PWA | Exists | Live manifest is Hijabi Gift, `id` `/`, `start_url` `/`. Till stays separate |
| Separate till manifest | Exists | Staff and admin pages link `/till.webmanifest`, `id` `/till`, `start_url` `/staff/pos`. Admin is then sent on to `/admin/pos` |
| Install prompt / screenshots / shortcuts | Missing | |
| Offline catalog or cart | Missing | Failed GET falls back to a logo |
| Web push | Missing | |
| `id` field | Exists | Shop `/`, till `/till` |

Chrome **Open in app** appears only after that origin’s PWA is installed. SellNearby is installed on the development PC; Hijabi Gift is not. Install the shop from a storefront page, and install the till from `/staff/pos` or `/admin/pos`.

## 6. Apps and channels

| Channel | Status | Notes |
| --- | --- | --- |
| Web | Exists | Primary D2C channel |
| WhatsApp | Partial | Scripted browse/cart/pay; needs Cloud credentials to go live |
| POS / till PWA | Exists | Local hardware: Epson; Square optional |
| Expo app | Partial | Register, verify, reset, MFA, refresh, logout, and GDPR are in the app. Checkout tags `MOBILE` and returns through `/app/order` then `hijabigift://`. Promo and gift note are still web-only. Local API until an EAS production build |
| App Store / Play listing | Partial | `eas.json` has preview and production profiles pointed at `https://hijabigift.com`. Apple and Google store accounts, EAS project, and the actual listing are still ops |

## 7. Plan vs code

The Dec 2026 business plan describes a built system. Remaining launch work is mostly ops: real catalogue, live Stripe, solicitor, VAT/Revenue, WhatsApp Meta, app stores, sitemap submit, and off-box backups. The VPS itself is live.

Mismatches to keep tracking:

- WhatsApp cannot sell coming-soon pieces
- Business plan (21 Dec 2026) says paid pre-order is later and not in the live shop. Code already sells coming-soon pieces when `preorderLimit` is set, and terms mention paid pre-order cancellation.
- Business plan says the PDP shows opacity, hijab style, and prayer-ready. The storefront now renders those fields. Seed pieces leave opacity and hijab style empty, and the product editor does not expose them.
- Business plan lists the customer app as built. Local code now has auth, `MOBILE` orders, and push send. Store listing still needs Apple and Google accounts.
- Features one-pager still lists Redis rate limit as proposed work. The API already rate-limits with Redis, fail-closed in production.
- Blueprint is a one-page sketch and omits size guide, RBAC, procurement, and POS hardware. Till PWA starts at `/staff/pos`.
- ERD is a core sketch and now names shipment allocation and expenses. The 8 Sep engineering audit is stale.
- Seed POs hit the 2,810 unit total on fewer SKUs than the calendar mix
- Stripe fee notes disagree: financial assumptions use ~1.4% + €0.25; the business plan uses 1.5% + €0.25

## 8. AI

**In-product AI: none.** Search is SQL `contains`. WhatsApp uses keyword intents. Restock is a formula. Photos are resized in the browser. Product descriptions can be filled from the title template. The development invoice mentions AI-assisted *building* of the software, not a shop feature.

Safe later uses, always with a person approving:

| Use | Why it fits | Guardrail |
| --- | --- | --- |
| Size suggestion | Charts already exist | Suggest only; point to chart and 14-day return |
| Catalog / campaign copy | Calendar already stores captions | Staff edit before publish; modest/religious wording reviewed |
| Demand draft | Reorder formula + Ramadan/Eid/winter | Draft PO only; never auto-send to mills |
| Similar-style search | Useful once catalogue grows | Product photos only; no customer selfies |
| Support helper | Policies, size guide, order status | Human handoff; no auto-refund or auto-broadcast |

Keep off: auto-pricing, unsupervised generative model photos, body-photo try-on, biometric processing.

If any of this ships, update privacy copy and keep an AI policy. None exists today because nothing is wired.

## 9. SEO, indexing, marketing, compliance, ops

Search engines do not share one console. Google and Bing have webmaster tools and sitemap submit. Brave Search has no Search Console, no sitemap upload, and no IndexNow; it crawls what Googlebot can crawl, and pages can be re-fetched at [search.brave.com/submit-url](https://search.brave.com/submit-url). DuckDuckGo largely follows Bing.

| Item | Status | Notes |
| --- | --- | --- |
| Titles, OG, Product + Breadcrumb JSON-LD | Exists | Home also has ClothingStore and WebSite search markup |
| `robots.txt` | Exists | Allows the shop; blocks admin, staff, account, cart, checkout, order |
| Sitemap | Exists | Walks every catalog page. Includes `/legal/business`, categories, collections, products. Live sitemap is deployed; product URLs appear after publish |
| Canonical URLs | Exists | Public pages point at `NEXT_PUBLIC_SITE_URL` |
| Private pages `noindex` | Exists | Cart, checkout, auth, account, consoles, order tracking |
| Google Search Console | Ops | HTML file `/google56e54ec8ef79e936.html` is live. Confirm Verify in Search Console, then submit `/sitemap.xml` |
| Bing Webmaster | Ops | HTML tag ready via `NEXT_PUBLIC_BING_SITE_VERIFICATION`. Same sitemap. DuckDuckGo follows Bing |
| Brave Search indexing | Ops | No webmaster tools. After Google can crawl, submit key URLs if a page is missing |
| www vs apex | Exists | Live `www` 301s to `https://hijabigift.com`. Canonicals already point at the apex host |
| Analytics / ads tags | Partial | GA4, Meta Pixel, TikTok Pixel load only after Accept, and only when env IDs are set. IDs are still empty |
| Cookie banner + consent table | Exists | Policy version `2026-12-24` |
| Legal pages | Exists | Solicitor review still open |
| VAT display flag | Partial | Checkout still computes 23% split internally |
| GDPR on web | Exists | App profile can export and delete the account |
| Accessibility pass | Partial | Skip link, focus rings, and muted contrast done. Product alt text and a full keyboard pass still open |
| VPS / Caddy / systemd runbooks | Exists as docs | See [`../runbooks/seo.md`](../runbooks/seo.md) |
| Caddyfile in repo | Exists | Production Caddy serves `infra/Caddyfile`. Deploy copies and reloads it |
| Daily off-box backups | Partial | `scripts/backup-postgres.sh` dumps to `/var/backups`. A daily job and an off-box copy are still ops |
| S3/R2 | Missing | Photos in `public/` and local uploads |
| CI | Partial | Lint, typecheck, unit tests, web build. No e2e, no CD, no Expo build |
| Helmet / APM | Missing | Custom headers, request IDs, optional Slack alerts |
| Rate limit | Exists | Redis, fail-closed in production |

Admin marketing calendar remains a publishing plan. It does not post to Instagram or TikTok.

## 10. Tracked next work

Do these in order. Tick them in this file when done.

### Now — launch the live shop

1. Publish in-stock products so `/shop` is not empty. Waiting while the real range is purchased. Keep the live shop empty. Do not seed production. Live categories are also empty. When pieces arrive: create categories, CSV import unpublished, photos, receive stock, enter landed cost and shipment charges, then publish.
1a. Record live running costs on Finance → Expenses. This does not need a catalogue. Hosting, domain, postage, packaging, wages, and equipment belong there once the invoices exist.
2. Production secrets: Stripe live, Resend, JWT, HTTPS origin, worker always on. Live health is ready at `9c34309`. Switch Stripe to live keys only after a successful test order.
3. Solicitor review, sole-trader/Revenue/VAT, Stripe Ireland.
4. Daily Postgres dump off the VPS. Backup script is in the repo. The daily job and off-box copy still need to be set on the server.

### Next — customer brand, indexing, and PWA

4a. ~~Point `www` at the apex host.~~ Done 24 Dec 2026 and live: `www` 301s to `https://hijabigift.com`. Still open: confirm Google Search Console Verify, submit `/sitemap.xml`, then do the same in Bing Webmaster. Brave: confirm Googlebot can crawl, then submit key URLs if needed.
4b. Add GA4 / Meta / TikTok IDs only after those accounts exist. Tags stay behind cookie Accept.

5. ~~Customer PWA: name Hijabi Gift, `start_url` `/`, shop icons. Keep till install separate.~~ Done 24 Dec 2026 and live after deploy. Install the shop from `/` and the till from `/staff/pos` or `/admin/pos`.
6. ~~Delivery/FAQ page and Contact in the header.~~ Done 24 Dec 2026 and live after deploy. WhatsApp click-to-chat stays hidden until the real shop number is set in `NEXT_PUBLIC_WHATSAPP_E164`.
7. ~~Shop sort + audience + occasion filters; show modest PDP attributes.~~ Done in code 24 Dec 2026. Seed products are Adult, so Kids currently returns an empty filter. Opacity and hijab style still need merchandising values.
8. ~~Sitemap all products; add `/legal/business`.~~ Done 24 Dec 2026 and live after deploy. Submit the sitemap in Google Search Console and Bing Webmaster.
9. ~~Cart/wishlist/PDP UI fixes listed in section 1.~~ Done in code 24 Dec 2026. Sale price appears after a merchandiser sets Compare-at EUR. Seed pieces have no sale price.

### Then — shop floor and app

10. ~~Till sells from the shop location after transfer.~~ Done in code 24 Dec 2026. Seed stock stays on the warehouse until staff transfer it. One Dublin till location for now.
11. ~~Staff returns desk and exchange policy that matches legal copy.~~ Done in code 24 Dec 2026. An exchange is a staff return plus a new till sale. Cash-up stays later while the shop opens occasionally.
12. ~~Expo auth parity, `MOBILE` tagging, push send, store listing.~~ Done in code 24 Dec 2026. App Store and Play still need Apple and Google accounts, then an EAS production build. Checkout promo and gift note stay web-only for now.
13. ~~Scan-to-receive on POs; stock movement history.~~ Done in code 24 Dec 2026. Scan a SKU on Receive, or type the quantity. Staff can receive after inbound tracking.
13a. ~~Stocktake / cycle count.~~ Done in code 24 Dec 2026. Count one location, scan with phone, tablet, or scanner, leave uncounted SKUs blank, then post. Cash-up stays later while the shop opens occasionally. Scan screens follow the phone and tablet camera rule.
13b. ~~Product CSV import and export.~~ Done in code 24 Dec 2026. Export or import styles, then SKUs. Optional photo URLs, one or several, up to five. Photos can also be added after import. New styles stay unpublished unless the file says otherwise.
13c. ~~Similar items and recently viewed.~~ Done in code 24 Dec 2026. PDP shows more pieces in the same category and audience. Recently viewed stays on this device and appears on the PDP and home. Complete the look stays later.
13d. ~~Storefront design pass.~~ Done 24 Dec 2026 and later tightened so shopping, the bag, and the account share one shop look.
13e. ~~Admin finance books: expenses, landed cost, shipment allocation, profit report, coupon warning.~~ Done in code 29 Dec 2026 and live after deploy. Checkout prices stay unchanged. A price floor stays off until every live SKU has a reviewed cost. Live Costs and Shipments stay empty until the real range is on the VPS.
13f. ~~Deploy ready check waits for the API without printing restart connection errors.~~ Done 29 Dec 2026 and live at `9c34309`. Later deploys: `bash scripts/deploy.sh`.

### Later — growth and AI

14. Cash-up / close till, float, and Z-report, when a regular shopfront needs a till close.
15. Gift wrap and gift cards, if the brand wants gifting as a line.
16. Size suggestion and copy drafts, human-approved.
17. Loyalty only after repeat-purchase data exists.
18. Arabic/Gaeilge only if the customer base needs it.

## Record rules

- Update this register when a capability moves Exists / Partial / Missing.
- Keep [`enterprise-readiness.md`](enterprise-readiness.md) for security/engineering P0s, and refresh its date when those items change.
- Do not treat seed supplier phones or example mill contacts as live outreach data.

## Change log

| Date | Change |
| --- | --- |
| 24 Dec 2026 | First full capability register: design, UI, commerce, admin, PWA, apps, plan, AI, SEO, ops. Live `/shop` empty. Category admin exists after this week’s merchandising work. |
| 24 Dec 2026 | Indexing pass: full sitemap, canonicals, noindex on private pages, store JSON-LD, consent-gated GA/Meta/TikTok hooks, Search Console/Bing env tags. Production deploy and webmaster accounts still open. |
| 24 Dec 2026 | Customer PWA split: shop manifest starts at `/`; staff and admin keep a separate till install. Production still serves the old till manifest until deploy. |
| 24 Dec 2026 | Delivery and FAQ page, Contact in the desktop header. WhatsApp click-to-chat is wired and waits for the real shop number. |
| 24 Dec 2026 | Shop sort, audience, and occasion filters. PDP shows occasion, opacity, hijab style, and prayer-ready. |
| 24 Dec 2026 | Cart lines link to the PDP. Wishlist asks size and colour. Sale price shows when compare-at is set. More pieces appends. Collections share shop filters. PDP hides SKU. Sold-out colour chips are disabled. |
| 24 Dec 2026 | Till sales, refunds, and returns use `dublin_shop` stock. Public catalog still sums every location. |
| 24 Dec 2026 | Staff returns desk: ticket lookup, mark till collection collected, walk-in return, restock, and refund. Exchange is a return plus a new sale. Cash-up parked as later while the shop opens occasionally. |
| 24 Dec 2026 | Staff and admin camera scan no longer needs the browser BarcodeDetector. iPad, iPhone, and Windows Chrome can use the camera. HTTPS is still required. |
| 24 Dec 2026 | Expo app: register, verify, reset, MFA, refresh, GDPR. App checkout writes `MOBILE`. Paid, shipped, and ready-to-collect orders send Expo push. Stripe returns through `/app/order` then `hijabigift://`. EAS profiles exist; store accounts are still ops. |
| 24 Dec 2026 | Scan-to-receive on purchase orders, staff receive desk, and stock movement history. Stocktake stays later. |
| 24 Dec 2026 | Stocktake / cycle count on staff and admin. Scan uses the phone or tablet camera as well as a USB scanner. Cash-up stays later. |
| 24 Dec 2026 | Product CSV import and export for styles and SKUs. Optional photo URLs on the style file; photos can also be added later. |
| 24 Dec 2026 | Production deploy: shop PWA, Delivery/FAQ, full sitemap, and empty catalogue are live. Real products wait until purchasing finishes. www still returns 200 beside apex. |
| 24 Dec 2026 | www-to-apex redirect added in Next and `infra/Caddyfile`. Backup script added. Live Caddy reload, webmaster accounts, and the daily off-box dump are still ops. |
| 24 Dec 2026 | Deploy now copies `infra/Caddyfile` and reloads Caddy, so www can redirect after the next pull. |
| 24 Dec 2026 | Live www now 301s to the apex host. Google Search Console verification file is live. Sitemap submit and Bing are still open. Shop stays empty while purchasing continues. |
| 24 Dec 2026 | PDP similar items by category and audience. Recently viewed on the PDP and home, stored on this device. Complete the look stays later. |
| 24 Dec 2026 | Storefront design pass: campaign hero, header wishlist, tablet search, shop chrome on `/user`, bag naming, empty bag, skeletons, focus rings, contrast, mini-bag dialog, shop-style account. Lookbook, kids landing, social footer, and mega-nav wait for real content. |
| 29 Dec 2026 | Admin finance books: expenses, landed cost, shipment freight/duty/clearance, profit report, coupon warning. Missing costs stay blank. Checkout is not blocked. |
| 29 Dec 2026 | Deploy ready check waits for the API without printing restart connection errors. Live release `9c34309`. |
| 30 Dec 2026 | Rechecked the live shop. Health ready. No categories, no published products, `/shop` still empty on purpose. Local cost reviews were not copied to the VPS. Expenses can be recorded before the catalogue exists. |
| 8 Sep 2026 | Older engineering snapshot in `enterprise-readiness.md`. Treat as historical. |
