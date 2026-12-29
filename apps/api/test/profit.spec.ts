import { describe, expect, it } from 'vitest';
import { expenseCreateSchema } from '@hijabigift/validation';
import { ROLE_PERMISSIONS } from '../src/modules/rbac/permissions';
import { buildProfitReport, expenseCostCents, lineCost } from '../src/modules/finance/profit';
import { allocateCents, landedCostCents, marginAdvice, promoUnitPriceCents, unitShareCents } from '../src/modules/finance/landed-cost';

describe('line cost', () => {
  it('does not treat a missing cost as zero', () => {
    expect(lineCost({ sku: 'HG-1', quantity: 1, unitCostCents: null, currentCostCents: 0 })).toEqual({
      cents: null,
      source: 'missing',
    });
  });

  it('prefers the cost snapshotted on the sale', () => {
    expect(lineCost({ sku: 'HG-1', quantity: 1, unitCostCents: 2200, currentCostCents: 1800 }).cents).toBe(2200);
  });
});

describe('expense cost', () => {
  it('keeps reclaimable VAT out of the cost', () => {
    expect(
      expenseCostCents({
        incurredOn: new Date('2026-12-01'),
        amountCents: 1230,
        vatCents: 230,
        vatTreatment: 'RECLAIMABLE',
        spreadMonths: null,
        layer: 'OPERATING',
        voidedAt: null,
      }),
    ).toEqual({ cents: 1000, review: false });
  });
});

describe('profit report', () => {
  it('separates gross profit, contribution, and net profit', () => {
    const report = buildProfitReport({
      from: '2026-12-01',
      to: '2026-12-31',
      orders: [
        {
          id: 'o1',
          status: 'DELIVERED',
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
          subtotalCents: 5000,
          discountCents: 500,
          shippingCents: 595,
          items: [{ sku: 'HG-1', quantity: 1, unitCostCents: 2200, currentCostCents: 2200 }],
        },
      ],
      refunds: [],
      expenses: [
        {
          incurredOn: new Date('2026-12-04'),
          amountCents: 650,
          vatCents: 0,
          vatTreatment: 'IN_COST',
          spreadMonths: null,
          layer: 'FULFILMENT',
          voidedAt: null,
        },
        {
          incurredOn: new Date('2026-12-01'),
          amountCents: 2000,
          vatCents: 0,
          vatTreatment: 'IN_COST',
          spreadMonths: null,
          layer: 'OPERATING',
          voidedAt: null,
        },
      ],
    });
    expect(report.netSalesCents).toBe(4500);
    expect(report.grossProfitCents).toBe(2300);
    expect(report.contributionCents).toBe(2245);
    expect(report.netProfitCents).toBe(245);
    expect(report.complete).toBe(true);
  });

  it('takes a refund off goods first, then off delivery income', () => {
    const report = buildProfitReport({
      orders: [
        {
          id: 'o1',
          status: 'REFUNDED',
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
          subtotalCents: 5000,
          discountCents: 0,
          shippingCents: 595,
          items: [{ sku: 'HG-1', quantity: 1, unitCostCents: 2200, currentCostCents: 2200 }],
        },
      ],
      refunds: [
        {
          orderId: 'o1',
          amountCents: 5595,
          orderStatus: 'REFUNDED',
          orderCreatedAt: new Date('2026-12-04T12:00:00.000Z'),
          goodsCents: 5000,
          shippingCents: 595,
          items: [{ sku: 'HG-1', quantity: 1, unitCostCents: 2200, currentCostCents: 2200 }],
        },
      ],
      expenses: [],
    });
    expect(report.netSalesCents).toBe(0);
    expect(report.deliveryIncomeCents).toBe(0);
    expect(report.cogsCents).toBe(0);
    expect(report.grossProfitCents).toBe(0);
  });

  it('marks the month incomplete when a sold unit has no cost', () => {
    const report = buildProfitReport({
      orders: [
        {
          id: 'o1',
          status: 'CONFIRMED',
          createdAt: new Date('2026-12-04T12:00:00.000Z'),
          subtotalCents: 5000,
          discountCents: 0,
          shippingCents: 0,
          items: [{ sku: 'HG-1', quantity: 2, unitCostCents: null, currentCostCents: 0 }],
        },
      ],
      refunds: [],
      expenses: [],
    });
    expect(report.cogsCents).toBe(0);
    expect(report.missingCostUnits).toBe(2);
    expect(report.complete).toBe(false);
    expect(report.grossProfitCents).toBe(5000);
  });

  it('spreads equipment across the months it covers', () => {
    const report = buildProfitReport({
      from: '2026-12-01',
      to: '2026-12-31',
      orders: [],
      refunds: [],
      expenses: [
        {
          incurredOn: new Date('2026-11-15'),
          amountCents: 12000,
          vatCents: 0,
          vatTreatment: 'IN_COST',
          spreadMonths: 12,
          layer: 'CAPITAL',
          voidedAt: null,
        },
      ],
    });
    expect(report.capitalChargeCents).toBe(1000);
    expect(report.capitalPurchaseCents).toBe(0);
    expect(report.netProfitCents).toBe(-1000);
  });
});

describe('finance access', () => {
  it('keeps wages and supplier cost off the staff role', () => {
    expect(ROLE_PERMISSIONS.admin).toContain('finance.read');
    expect(ROLE_PERMISSIONS.admin).toContain('finance.write');
    expect(ROLE_PERMISSIONS.staff).not.toContain('finance.read');
    expect(ROLE_PERMISSIONS['super-admin']).not.toContain('finance.read');
  });
});

describe('landed cost', () => {
  it('spreads a shipment total and keeps the remainder on the largest line', () => {
    expect(allocateCents(100, [1, 1, 1])).toEqual([34, 33, 33]);
  });

  it('does not invent a landed cost when review is missing', () => {
    const result = landedCostCents({
      supplierCostCents: 2200,
      packagingCents: 40,
      labelCents: 10,
      freightShareCents: 100,
      dutyShareCents: 0,
      clearanceShareCents: 0,
      importVatShareCents: 0,
      importVatTreatment: 'IN_COST',
      costReviewedAt: null,
      openShipmentCosts: false,
    });
    expect(result.complete).toBe(false);
    expect(result.cents).toBeNull();
  });

  it('advises the largest discount that still covers landed cost', () => {
    expect(marginAdvice(5000, 2200)).toEqual({ marginCents: 2800, maxSafeDiscountCents: 2800 });
  });

  it('turns a shipment share into a unit cost', () => {
    expect(unitShareCents(1000, 10)).toBe(100);
  });

  it('keeps landed cost incomplete while import VAT still needs a decision', () => {
    const result = landedCostCents({
      supplierCostCents: 2200,
      packagingCents: 0,
      labelCents: 0,
      freightShareCents: 0,
      dutyShareCents: 0,
      clearanceShareCents: 0,
      importVatShareCents: 0,
      importVatTreatment: 'REVIEW',
      costReviewedAt: new Date('2026-12-29'),
      openShipmentCosts: false,
    });
    expect(result.complete).toBe(false);
    expect(result.missing).toContain('import VAT');
  });

  it('prices a percent coupon from basis points', () => {
    expect(promoUnitPriceCents(5000, 'PERCENT', 1000, 5000)).toBe(4500);
  });
});

describe('expense validation', () => {
  it('rejects a negative amount', () => {
    const parsed = expenseCreateSchema.safeParse({
      incurredOn: '2026-12-01',
      categoryId: '11111111-1111-4111-8111-111111111111',
      payee: 'An Post',
      amountCents: 0,
    });
    expect(parsed.success).toBe(false);
  });
});
