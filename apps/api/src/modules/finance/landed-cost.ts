export type VatTreatment = 'IN_COST' | 'RECLAIMABLE' | 'REVIEW';
export type AllocationBasis = 'QUANTITY' | 'VALUE';

export type LandedParts = {
  supplierCostCents: number | null;
  packagingCents: number;
  labelCents: number;
  freightShareCents: number;
  dutyShareCents: number;
  clearanceShareCents: number;
  importVatShareCents: number;
  importVatTreatment: VatTreatment;
  costReviewedAt: Date | string | null;
  openShipmentCosts: boolean;
};

export function allocateCents(totalCents: number, weights: number[]) {
  if (totalCents <= 0 || !weights.length) return weights.map(() => 0);
  const sum = weights.reduce((acc, weight) => acc + Math.max(0, weight), 0);
  if (sum <= 0) return weights.map(() => 0);
  const shares = weights.map((weight) => Math.floor((totalCents * Math.max(0, weight)) / sum));
  let left = totalCents - shares.reduce((acc, share) => acc + share, 0);
  const order = weights
    .map((weight, index) => ({ weight, index }))
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  for (const row of order) {
    if (left <= 0) break;
    shares[row.index] = (shares[row.index] ?? 0) + 1;
    left -= 1;
  }
  return shares;
}

export function importVatInCost(shareCents: number, treatment: VatTreatment) {
  if (treatment === 'IN_COST') return shareCents;
  return 0;
}

export function unitShareCents(totalCents: number, quantity: number) {
  if (quantity <= 0 || totalCents <= 0) return 0;
  return Math.round(totalCents / quantity);
}

export function landedCostCents(parts: LandedParts) {
  const missing: string[] = [];
  if (parts.supplierCostCents == null || parts.supplierCostCents <= 0) missing.push('supplier cost');
  if (!parts.costReviewedAt) missing.push('review');
  if (parts.openShipmentCosts) missing.push('shipment costs');
  if (parts.importVatTreatment === 'REVIEW') missing.push('import VAT');
  if (missing.length) return { cents: null as number | null, missing, complete: false };
  const cents =
    (parts.supplierCostCents ?? 0) +
    parts.packagingCents +
    parts.labelCents +
    parts.freightShareCents +
    parts.dutyShareCents +
    parts.clearanceShareCents +
    importVatInCost(parts.importVatShareCents, parts.importVatTreatment);
  return { cents, missing, complete: true };
}

export function marginAdvice(priceCents: number, landedCents: number | null) {
  if (landedCents == null) {
    return { marginCents: null as number | null, maxSafeDiscountCents: null as number | null };
  }
  const marginCents = priceCents - landedCents;
  return {
    marginCents,
    maxSafeDiscountCents: Math.max(0, marginCents),
  };
}

export function promoUnitPriceCents(priceCents: number, type: 'PERCENT' | 'FIXED', value: number, basketCents: number) {
  if (type === 'PERCENT') return Math.max(0, priceCents - Math.round((priceCents * value) / 10000));
  if (basketCents <= 0) return priceCents;
  const share = Math.round((priceCents * Math.min(value, basketCents)) / basketCents);
  return Math.max(0, priceCents - share);
}
