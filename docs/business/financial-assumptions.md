# Financial assumptions (planning, not accounting)

## Brief totals (keep as targets)

- Units: 2,810
- Procurement: €19,400
- Revenue: €81,450
- Gross: €62,050
- After €28,364 investment: €33,686 net / 41.3% — **only if that investment already includes opex**

## Books in the admin

Admin Finance records expenses, shipment freight, duty, and clearance, and the landed cost of each live SKU. The profit report shows gross profit, contribution, and net profit for a date range. A missing product cost is flagged. It is not treated as zero. Coupon screens warn when a reviewed SKU would sell below landed cost. Checkout prices are unchanged, and a sale is not blocked while any live SKU still lacks a reviewed cost.

See [`../runbooks/finance.md`](../runbooks/finance.md).

On **30 Dec 2026** the live VPS had no categories and no published products. Local cost reviews from the development database were not copied to production. Do not seed production. Expenses can be recorded before the catalogue exists. Landed cost and shipment charges wait until real SKUs and inbound shipments are on the live admin.

## Costs the books can now record

Hosting, domain, packaging, labels, postage, wages, equipment, ads, WhatsApp fees, Stripe fees, and shipment freight, duty, and clearance belong in Admin Finance once the real invoices exist. Until those rows are entered, treat net profit as incomplete.

## Planning notes that still need a live figure

| Item | Notes |
| --- | --- |
| Stripe | ~1.4% + €0.25 EEA cards (confirm current Ireland pricing). Record actual card fees as fulfilment expenses. |
| Shipping | An Post / courier; free over €120 in code. Record actual postage as a fulfilment expense. |
| Returns reserve | Fashion 15–30%; 14-day law. The profit report counts a refund in the month it was issued. |
| Packaging / photography | Record as expenses, and as SKU packaging or labels when the cost sits on the piece. |
| Ads | Meta/TikTok, once those accounts exist |
| WhatsApp | Conversation-based fees, once that channel is on |
| Labour / accountant / hosting | Record as operating expenses when invoices exist |

## Growth (scenarios, not commitments)

- Y2 revenue €144k–€216k
- Y3 €240k–€360k
- Y4 €360k–€480k
- Y5 €480k–€660k
