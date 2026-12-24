'use client';

import { StocktakeDesk } from '@/components/stocktake-desk';

export default function AdminStocktake() {
  return (
    <StocktakeDesk description="Count one location at a time. Scan with the phone, tablet, or barcode scanner. Blank SKUs keep the current on-hand." />
  );
}
