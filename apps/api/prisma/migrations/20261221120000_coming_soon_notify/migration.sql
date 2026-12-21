-- AlterTable
ALTER TABLE "Product" ADD COLUMN "comingSoon" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN "releaseAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ProductNotify" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductNotify_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProductNotify_productId_email_key" ON "ProductNotify"("productId", "email");
CREATE INDEX "ProductNotify_email_idx" ON "ProductNotify"("email");

ALTER TABLE "ProductNotify" ADD CONSTRAINT "ProductNotify_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep local seed logins working after the Hijabi Gift email rebrand.
UPDATE "User" SET "email" = REPLACE("email", '@motivefashion.com', '@hijabigift.com') WHERE "email" LIKE '%@motivefashion.com';
UPDATE "User" SET "email" = REPLACE("email", '@motivefashion.ie', '@hijabigift.com') WHERE "email" LIKE '%@motivefashion.ie';
