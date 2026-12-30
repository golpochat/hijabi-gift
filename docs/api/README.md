# REST API (`/api/v1`)

Machine-readable spec: `GET /api/v1/openapi.json` (OpenAPI 3.1). Source: `apps/api/src/openapi.ts`.

## Public

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/health/ready` | Postgres + Redis |
| GET | `/openapi.json` | OpenAPI 3.1 |
| GET | `/catalog/categories` | |
| GET | `/catalog/collections` | |
| GET | `/catalog/products` | Query: category, collection, q, occasion, audience, sort, size, colour, inStock, forSale, sku, cursor, limit. `forSale=1` reports `dublin_shop` availability for the till |
| GET | `/catalog/products/:slug` | |
| GET | `/cart` | Query cartId / sessionKey / channel. Expo sends `channel=MOBILE` |
| POST | `/cart` | Create. Expo sends `channel=MOBILE` |
| POST | `/cart/:id/items` | Reserve stock |
| GET | `/checkout/options` | Fulfilment, public payments, county rates |
| POST | `/checkout/quote` | Shipping, promo, totals |
| POST | `/checkout/session` | Create order (guest allowed). Expo sends `channel: MOBILE` |
| POST | `/checkout/:orderId/pay` | Stripe session or mock; public web is card-only |
| GET | `/orders/:id/track` | Tokenised |
| POST | `/webhooks/stripe` | Raw body |
| GET/POST | `/webhooks/whatsapp` | Verify + inbound |
| POST | `/webhooks/square` | Optional Square terminal |

## Auth

`POST /auth/register` `POST /auth/login` `POST /auth/refresh` `POST /auth/logout`

`POST /auth/change-password` `POST /auth/change-email` `POST /auth/verify-email`

Signed-in users change password with the current password. An email change needs the current password, a unique new address, and a verification link. The old email stays until the new one is confirmed.

Customer accounts register on the storefront and must verify email. Admin and Staff accounts are created only by invitation.

`POST /auth/invite/preview` `POST /auth/invite/accept`

Access JWTs last 15 minutes. Refresh tokens are hashed at rest, rotated on use, and revoked on logout.

## Account (JWT)

`GET /account/me` `/account/orders` `/account/wishlist` `/account/addresses` `/account/gdpr-export` `POST /account/gdpr-delete` `POST /account/push-tokens`

Paid, shipped, and ready-to-collect orders send Expo push to stored tokens. `EXPO_ACCESS_TOKEN` is optional.

Addresses: `POST /account/addresses` `PATCH /account/addresses/:id` `POST /account/addresses/:id/default` `DELETE /account/addresses/:id`

`GET /account/me` includes `roles[]` and `permissions[]` from memberships (not the JWT).

## Access (RBAC)

Enforced permission **keys** live in code (`PERMISSION_CATALOG`). Labels, groups, and extra keys can be created and edited. Extra keys do not unlock a route until the product starts checking them.

The `super-admin` role and its user are omitted from list endpoints. They cannot be created, assigned, or deleted here. Locked keys `*` and `dashboard.super` cannot be granted to other roles. System roles `admin`, `staff`, and `customer` can be edited but not deleted.

`GET|POST /rbac/permissions` `PATCH|DELETE /rbac/permissions/:id`  
`GET|POST /rbac/roles` `GET|PATCH|DELETE /rbac/roles/:id`  
`GET /rbac/users` `PUT /rbac/users/:id/roles`  
`GET|POST /rbac/invites` `POST /rbac/invites/:id/resend` `POST /rbac/invites/:id/revoke`

Invitations send a branded Hijabi Gift email. The invitee sets a password from `/auth/invite`. Super-admin cannot be invited.

Requires `rbac.roles.write`. Listing or assigning users also needs `rbac.users.assign`. Super-admin `*` still passes every gate.

## Admin (permission keys)

Products, inventory, orders, customers, locations, promo codes, analytics, finance, procurement, checkout methods / county rates (`commerce.settings`), POS print, WhatsApp broadcast, marketing calendar. Each route uses `RequirePermissions` (for example `analytics.read`, `pos.sale`). Super-admin `*` passes all. `GET /admin/orders/:id` returns one order from any channel. `POST /admin/pos/print/:orderId` sends an ESC/POS receipt for any paid order to `POS_PRINTER_NAME` (Windows USB queue), `POS_PRINTER_PORT` (USB COM), or `POS_PRINTER_HOST:9100` and still returns `preview`.

## Finance

Admin only. `finance.read` to view, `finance.write` to record.

`GET /admin/finance/categories` expense categories by profit layer  
`GET|POST /admin/finance/expenses` `PATCH|DELETE /admin/finance/expenses/:id`  
`GET /admin/finance/costs` `PATCH /admin/finance/costs/:variantId` landed cost for published SKUs  
`GET /admin/finance/shipments` `PATCH /admin/finance/shipments/:id` freight, duty, clearance, import VAT  
`GET /admin/finance/coupon-risk` warns when a coupon would sell a reviewed SKU below landed cost  
`GET /admin/finance/readiness` live SKUs still missing a reviewed landed cost  
`GET /admin/finance/profit` `GET /admin/finance/profit/export`

A missing cost stays blank. Checkout prices are unchanged. See [`../runbooks/finance.md`](../runbooks/finance.md).

`GET /admin/products/export?kind=styles|variants` downloads a product CSV. Add `template=1` for headers only. `POST /admin/products/import` `{ kind, csv }` upserts styles or SKUs. Style rows may include up to five optional photo URLs. Stock quantities are not imported.

## Stock

`POST /stock/adjust` `POST /stock/transfer` `POST /stock/stocktake` `GET /stock/suggestions` `GET /stock/movements`

Stocktake posts counted quantities for one location. Uncounted SKUs stay untouched. A count cannot go below reserved stock.

Staff goods-in: `GET /staff/procurement/inbound` `POST /staff/procurement/shipments/:id/receive` (`inventory.adjust`). Admin receive uses the same stock path after tracking is added.

Reservations use a single `UPDATE ... WHERE ("onHand" - reserved) >= qty` so two checkouts cannot take the last unit.

Promo `PERCENT` values are **basis points** (1000 = 10% off). `FIXED` values are EUR cents.

## Channels

`POST /channels/pos/sales` (staff/admin till: one or more SKU lines; prices from catalogue; stock from `dublin_shop`, or the till device location)

Staff returns: `GET /staff/returns/lookup?q=` finds a sale by ticket or order reference. `POST /staff/orders/:id/collect` marks a till collection sale collected after counter handover. `POST /staff/returns` opens the return. Restock follows the original channel.
