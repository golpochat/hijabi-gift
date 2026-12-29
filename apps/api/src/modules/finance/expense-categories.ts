import type { ExpenseLayer } from '../../../generated/prisma';

export const BUILT_IN_EXPENSE_CATEGORIES: {
  slug: string;
  name: string;
  layer: ExpenseLayer;
  sortOrder: number;
}[] = [
  { slug: 'outbound-postage', name: 'Outbound postage', layer: 'FULFILMENT', sortOrder: 10 },
  { slug: 'outbound-packaging', name: 'Mailers and tissue', layer: 'FULFILMENT', sortOrder: 20 },
  { slug: 'shipping-labels', name: 'Shipping labels', layer: 'FULFILMENT', sortOrder: 30 },
  { slug: 'card-fees', name: 'Card fees', layer: 'FULFILMENT', sortOrder: 40 },
  { slug: 'return-reserve', name: 'Return reserve', layer: 'FULFILMENT', sortOrder: 50 },
  { slug: 'ink-and-rolls', name: 'Ink, label rolls, till rolls', layer: 'OPERATING', sortOrder: 60 },
  { slug: 'domain', name: 'Domain and email', layer: 'OPERATING', sortOrder: 70 },
  { slug: 'vps', name: 'VPS and hosting', layer: 'OPERATING', sortOrder: 80 },
  { slug: 'wages', name: 'Wages and drawings', layer: 'OPERATING', sortOrder: 90 },
  { slug: 'accountant', name: 'Accountant', layer: 'OPERATING', sortOrder: 100 },
  { slug: 'ads', name: 'Ads and WhatsApp fees', layer: 'OPERATING', sortOrder: 110 },
  { slug: 'software', name: 'Software and development', layer: 'OPERATING', sortOrder: 120 },
  { slug: 'other-operating', name: 'Other running cost', layer: 'OPERATING', sortOrder: 130 },
  { slug: 'printer', name: 'Printer', layer: 'CAPITAL', sortOrder: 140 },
  { slug: 'scanner', name: 'Scanner', layer: 'CAPITAL', sortOrder: 150 },
  { slug: 'computer', name: 'Computer', layer: 'CAPITAL', sortOrder: 160 },
  { slug: 'tablet', name: 'Tablet', layer: 'CAPITAL', sortOrder: 170 },
  { slug: 'phone', name: 'Phone', layer: 'CAPITAL', sortOrder: 180 },
  { slug: 'other-equipment', name: 'Other equipment', layer: 'CAPITAL', sortOrder: 190 },
];
