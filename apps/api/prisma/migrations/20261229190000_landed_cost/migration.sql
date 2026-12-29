-- Landed cost parts, shipment charges, and allocation onto received units.
CREATE TYPE "AllocationBasis" AS ENUM ('QUANTITY', 'VALUE');

ALTER TABLE "ProductVariant" ADD COLUMN "supplierCostCents" INTEGER;
ALTER TABLE "ProductVariant" ADD COLUMN "packagingCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "labelCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "freightShareCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "dutyShareCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "clearanceShareCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "importVatShareCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "ProductVariant" ADD COLUMN "costReviewedAt" TIMESTAMP(3);

UPDATE "ProductVariant" SET "supplierCostCents" = "costCents" WHERE "costCents" > 0;

ALTER TABLE "InboundShipment" ADD COLUMN "freightCents" INTEGER;
ALTER TABLE "InboundShipment" ADD COLUMN "dutyCents" INTEGER;
ALTER TABLE "InboundShipment" ADD COLUMN "clearanceCents" INTEGER;
ALTER TABLE "InboundShipment" ADD COLUMN "importVatCents" INTEGER;
ALTER TABLE "InboundShipment" ADD COLUMN "importVatTreatment" "VatTreatment" NOT NULL DEFAULT 'IN_COST';
ALTER TABLE "InboundShipment" ADD COLUMN "allocationBasis" "AllocationBasis" NOT NULL DEFAULT 'QUANTITY';
ALTER TABLE "InboundShipment" ADD COLUMN "costsSavedAt" TIMESTAMP(3);
ALTER TABLE "InboundShipment" ADD COLUMN "allocatedAt" TIMESTAMP(3);

CREATE TABLE "ShipmentAllocation" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "freightShareCents" INTEGER NOT NULL DEFAULT 0,
    "dutyShareCents" INTEGER NOT NULL DEFAULT 0,
    "clearanceShareCents" INTEGER NOT NULL DEFAULT 0,
    "importVatShareCents" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ShipmentAllocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ShipmentAllocation_shipmentId_variantId_key" ON "ShipmentAllocation"("shipmentId", "variantId");
CREATE INDEX "ShipmentAllocation_variantId_idx" ON "ShipmentAllocation"("variantId");

ALTER TABLE "ShipmentAllocation" ADD CONSTRAINT "ShipmentAllocation_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "InboundShipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShipmentAllocation" ADD CONSTRAINT "ShipmentAllocation_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
