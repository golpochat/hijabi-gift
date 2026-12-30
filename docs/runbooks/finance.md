# Runbook — finance books

Admin Finance is the shop book for expenses, landed cost, and profit. It does not change checkout prices. A sale is not blocked while a live SKU still lacks a reviewed cost.

Staff cannot open these screens. Admin needs `finance.read` to view and `finance.write` to record.

## What can be entered now

The live VPS has no catalogue until real pieces are imported. Expenses can still be recorded.

1. Open `/admin/finance/expenses`.
2. Record running costs as they happen: hosting, domain, postage, packaging, wages, equipment, ads.
3. Equipment can be spread across months. Other layers are charged in the month they are incurred.
4. Leave VAT on **Needs a VAT decision** until the treatment is known. The profit report stays incomplete while that flag is set.

## Landed cost, after SKUs exist

1. Import or create the styles and SKUs, then publish the styles that should appear on Costs. The list shows published, active SKUs.
2. Open `/admin/finance/costs`.
3. Enter supplier cost, packaging, and price labels. Mark reviewed only when the figures match what was paid.
4. A missing figure stays blank. It does not become zero.

## Shipment charges

1. Ship and receive the purchase order first.
2. Open `/admin/finance/shipments`.
3. Enter freight, customs duty, customs handling, and import VAT. Type 0 only when that charge does not apply. A blank stays missing.
4. Save and allocate. The shares are spread onto received units by quantity or by supplier value.
5. Do not type freight or duty again on the product.

## Profit

Open `/admin/finance` for gross profit, contribution, and net profit over a date range. Export CSV from the same screen. A missing product cost is flagged and left out of cost of goods. It is not treated as zero.

Coupon screens warn when a reviewed SKU would sell below landed cost. Checkout still accepts the code.

## Production

Do not copy the local demo catalogue, local cost reviews, or seed data onto the VPS. Enter the real supplier figures for the live range.
