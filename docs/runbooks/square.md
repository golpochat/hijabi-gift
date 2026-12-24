# Runbook — Square POS

Hijabi Gift DB is the system of record. Square is a terminal.

1. Create a `PosDevice` bound to `dublin_shop` (seed: Till 1).
2. Set `SQUARE_WEBHOOK_SIGNATURE_KEY` and `SQUARE_WEBHOOK_NOTIFICATION_URL` to the public `POST /api/v1/webhooks/square` URL.
3. Map Square catalog SKUs 1:1 with `ProductVariant.sku` (seed prefix `MF-`).
4. Sales can also be taken on `/admin/pos` and `/staff/pos`. Browse by category (one page of products, not every size). Size/colour in a modal. Cash or card, collect or Ireland delivery, coupon, email receipt, Epson print. Till availability and sales use `dublin_shop` stock after a warehouse transfer. Install the till as a PWA from `/staff/pos` or `/admin/pos`; those pages use `/till.webmanifest` with start URL `/staff/pos` (admin is sent on to `/admin/pos`). Storefront pages install the shop PWA instead. Live camera scan needs HTTPS. Staff and admin Scan uses the device camera on the till, inventory, pack, receive, movements, and stocktake, including iPad Safari and Windows Chrome. A USB or Bluetooth scanner still types into the box.
5. Production refuses unsigned Square callbacks when the signature key is missing.
6. Receipts: `POST /admin/pos/print/:orderId` sends ESC/POS to an Epson TM-T20III for any paid web, till, WhatsApp, or app order. USB on this PC: `POS_PRINTER_NAME=EPSON TM-T20III Receipt` (Windows queue on USB003). `POS_PRINTER_PORT=COM3` is Epson COM emulation and does not reach the printer while it is in USB printer mode. Network: `POS_PRINTER_HOST` on port 9100. Square is not required for printing. The first successful print is the original. A later successful print of the same ticket is marked `DUPLICATE COPY`. A failed first print can be retried as the original. Print on demand from Orders; web checkout does not auto-print. Reprint the last till sale from POS.
