export type VatTreatment = 'IN_COST' | 'RECLAIMABLE' | 'REVIEW';
export type ExpenseLayer = 'FULFILMENT' | 'OPERATING' | 'CAPITAL';

export type ProfitLine = {
  quantity: number;
  unitCostCents: number | null;
  currentCostCents: number;
  currentCostReviewed?: boolean;
  sku: string;
};

export type ProfitOrder = {
  id: string;
  status: string;
  createdAt: Date;
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  items: ProfitLine[];
};

export type ProfitRefund = {
  orderId: string;
  amountCents: number;
  orderStatus: string;
  orderCreatedAt: Date;
  goodsCents: number;
  shippingCents: number;
  items: ProfitLine[];
};

export type ProfitExpense = {
  incurredOn: Date;
  amountCents: number;
  vatCents: number;
  vatTreatment: VatTreatment;
  spreadMonths: number | null;
  layer: ExpenseLayer;
  voidedAt: Date | null;
};

export type ProfitReport = {
  goodsSalesCents: number;
  refundCents: number;
  refundGoodsCents: number;
  refundDeliveryCents: number;
  netSalesCents: number;
  deliveryIncomeCents: number;
  cogsCents: number;
  cogsCreditCents: number;
  grossProfitCents: number;
  fulfilmentCents: number;
  contributionCents: number;
  operatingCents: number;
  capitalChargeCents: number;
  capitalPurchaseCents: number;
  netProfitCents: number;
  orderCount: number;
  unitsSold: number;
  missingCostUnits: number;
  estimatedCostUnits: number;
  reviewExpenseCount: number;
  missingSkus: string[];
  complete: boolean;
};

function dublinDay(date: Date) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Europe/Dublin' });
}

function monthKey(date: Date) {
  return dublinDay(date).slice(0, 7);
}

function addMonths(ym: string, count: number) {
  const [year, month] = ym.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1 + count, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthsInRange(from?: string, to?: string) {
  if (!from || !to) return null;
  const months: string[] = [];
  let cursor = from.slice(0, 7);
  const end = to.slice(0, 7);
  while (cursor <= end) {
    months.push(cursor);
    cursor = addMonths(cursor, 1);
  }
  return months;
}

export function lineCost(line: ProfitLine): { cents: number | null; source: 'snapshot' | 'current' | 'missing' } {
  if (line.unitCostCents != null && line.unitCostCents > 0) {
    return { cents: line.unitCostCents, source: 'snapshot' };
  }
  if (line.currentCostReviewed !== false && line.currentCostCents > 0) {
    return { cents: line.currentCostCents, source: 'current' };
  }
  return { cents: null, source: 'missing' };
}

export function expenseCostCents(expense: ProfitExpense): { cents: number; review: boolean } {
  if (expense.voidedAt) return { cents: 0, review: false };
  if (expense.vatTreatment === 'REVIEW') return { cents: 0, review: true };
  if (expense.vatTreatment === 'RECLAIMABLE') {
    if (expense.vatCents < 1 || expense.vatCents > expense.amountCents) return { cents: 0, review: true };
    return { cents: expense.amountCents - expense.vatCents, review: false };
  }
  return { cents: expense.amountCents, review: false };
}

function capitalChargeCents(expense: ProfitExpense, from?: string, to?: string) {
  const cost = expenseCostCents(expense);
  if (cost.review || !expense.spreadMonths || expense.spreadMonths < 1) {
    return { chargeCents: 0, purchaseCents: cost.cents, review: cost.review };
  }
  const months = monthsInRange(from, to);
  const start = monthKey(expense.incurredOn);
  const base = Math.floor(cost.cents / expense.spreadMonths);
  const remainder = cost.cents - base * expense.spreadMonths;
  let chargeCents = 0;
  for (let i = 0; i < expense.spreadMonths; i += 1) {
    const month = addMonths(start, i);
    const inRange = months ? months.includes(month) : true;
    if (inRange) chargeCents += base + (i === 0 ? remainder : 0);
  }
  const purchaseInRange =
    !from || !to
      ? true
      : dublinDay(expense.incurredOn) >= from && dublinDay(expense.incurredOn) <= to;
  return { chargeCents, purchaseCents: purchaseInRange ? cost.cents : 0, review: false };
}

function sumLineCosts(items: ProfitLine[], missing: Set<string>) {
  let cogsCents = 0;
  let units = 0;
  let missingCostUnits = 0;
  let estimatedCostUnits = 0;
  for (const item of items) {
    units += item.quantity;
    const cost = lineCost(item);
    if (cost.source === 'missing' || cost.cents == null) {
      missingCostUnits += item.quantity;
      missing.add(item.sku);
      continue;
    }
    if (cost.source === 'current') estimatedCostUnits += item.quantity;
    cogsCents += cost.cents * item.quantity;
  }
  return { cogsCents, units, missingCostUnits, estimatedCostUnits };
}

export function buildProfitReport(input: {
  from?: string;
  to?: string;
  orders: ProfitOrder[];
  refunds: ProfitRefund[];
  expenses: ProfitExpense[];
}): ProfitReport {
  const missing = new Set<string>();
  let goodsSalesCents = 0;
  let deliveryIncomeCents = 0;
  let cogsCents = 0;
  let unitsSold = 0;
  let missingCostUnits = 0;
  let estimatedCostUnits = 0;

  for (const order of input.orders) {
    goodsSalesCents += order.subtotalCents - order.discountCents;
    deliveryIncomeCents += order.shippingCents;
    const costs = sumLineCosts(order.items, missing);
    cogsCents += costs.cogsCents;
    unitsSold += costs.units;
    missingCostUnits += costs.missingCostUnits;
    estimatedCostUnits += costs.estimatedCostUnits;
  }

  let refundCents = 0;
  let refundGoodsCents = 0;
  let refundDeliveryCents = 0;
  let cogsCreditCents = 0;
  const soldOrderIds = new Set(input.orders.map((order) => order.id));
  const credited = new Set<string>();
  const refundedOnOrder = new Map<string, number>();
  for (const refund of input.refunds) {
    refundCents += refund.amountCents;
    const already = refundedOnOrder.get(refund.orderId) ?? 0;
    const goodsLeft = Math.max(0, refund.goodsCents - already);
    const goodsPart = Math.min(refund.amountCents, goodsLeft);
    refundGoodsCents += goodsPart;
    refundDeliveryCents += refund.amountCents - goodsPart;
    refundedOnOrder.set(refund.orderId, already + refund.amountCents);
    if (refund.orderStatus !== 'REFUNDED' || credited.has(refund.orderId)) continue;
    credited.add(refund.orderId);
    const creditMissing = soldOrderIds.has(refund.orderId) ? new Set<string>() : missing;
    const costs = sumLineCosts(refund.items, creditMissing);
    cogsCreditCents += costs.cogsCents;
    if (!soldOrderIds.has(refund.orderId)) {
      missingCostUnits += costs.missingCostUnits;
      estimatedCostUnits += costs.estimatedCostUnits;
    }
  }

  let fulfilmentCents = 0;
  let operatingCents = 0;
  let capitalCharge = 0;
  let capitalPurchaseCents = 0;
  let reviewExpenseCount = 0;

  for (const expense of input.expenses) {
    if (expense.voidedAt) continue;
    if (expense.layer === 'CAPITAL') {
      const capital = capitalChargeCents(expense, input.from, input.to);
      if (capital.review) reviewExpenseCount += 1;
      capitalCharge += capital.chargeCents;
      capitalPurchaseCents += capital.purchaseCents;
      continue;
    }
    const cost = expenseCostCents(expense);
    if (cost.review) {
      reviewExpenseCount += 1;
      continue;
    }
    if (expense.layer === 'FULFILMENT') fulfilmentCents += cost.cents;
    else operatingCents += cost.cents;
  }

  const netSalesCents = goodsSalesCents - refundGoodsCents;
  const netDeliveryCents = deliveryIncomeCents - refundDeliveryCents;
  const netCogsCents = cogsCents - cogsCreditCents;
  const grossProfitCents = netSalesCents - netCogsCents;
  const contributionCents = grossProfitCents + netDeliveryCents - fulfilmentCents;
  const netProfitCents = contributionCents - operatingCents - capitalCharge;
  const complete = missingCostUnits === 0 && reviewExpenseCount === 0;

  return {
    goodsSalesCents,
    refundCents,
    refundGoodsCents,
    refundDeliveryCents,
    netSalesCents,
    deliveryIncomeCents: netDeliveryCents,
    cogsCents: netCogsCents,
    cogsCreditCents,
    grossProfitCents,
    fulfilmentCents,
    contributionCents,
    operatingCents,
    capitalChargeCents: capitalCharge,
    capitalPurchaseCents,
    netProfitCents,
    orderCount: input.orders.length,
    unitsSold,
    missingCostUnits,
    estimatedCostUnits,
    reviewExpenseCount,
    missingSkus: [...missing].sort(),
    complete,
  };
}
