-- AlterTable
ALTER TABLE "ProductVariant" ADD COLUMN "preorderLimit" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "ProductNotify" ADD COLUMN "variantId" TEXT;
ALTER TABLE "ProductNotify" ADD COLUMN "size" TEXT;
ALTER TABLE "ProductNotify" ADD COLUMN "color" TEXT;

DROP INDEX "ProductNotify_productId_email_key";
CREATE UNIQUE INDEX "ProductNotify_productId_email_variantId_key" ON "ProductNotify"("productId", "email", "variantId");
CREATE INDEX "ProductNotify_variantId_idx" ON "ProductNotify"("variantId");

ALTER TABLE "ProductNotify" ADD CONSTRAINT "ProductNotify_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN "preorder" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "preorder" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Order" ADD COLUMN "preorderStocked" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Order" ADD COLUMN "releaseAt" TIMESTAMP(3);
