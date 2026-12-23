-- CreateEnum
CREATE TYPE "SizeChartAudience" AS ENUM ('ADULT', 'KIDS');

-- AlterTable
ALTER TABLE "Product" ADD COLUMN "audience" "SizeChartAudience" NOT NULL DEFAULT 'ADULT';

-- CreateTable
CREATE TABLE "SizeChart" (
    "id" TEXT NOT NULL,
    "categorySlug" TEXT NOT NULL,
    "audience" "SizeChartAudience" NOT NULL DEFAULT 'ADULT',
    "title" TEXT NOT NULL,
    "intro" TEXT,
    "guidance" TEXT,
    "measurePhoto" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "columns" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SizeChart_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SizeChartRow" (
    "id" TEXT NOT NULL,
    "chartId" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "values" JSONB NOT NULL,

    CONSTRAINT "SizeChartRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SizeChart_categorySlug_audience_key" ON "SizeChart"("categorySlug", "audience");

-- CreateIndex
CREATE UNIQUE INDEX "SizeChartRow_chartId_size_key" ON "SizeChartRow"("chartId", "size");

-- AddForeignKey
ALTER TABLE "SizeChartRow" ADD CONSTRAINT "SizeChartRow_chartId_fkey" FOREIGN KEY ("chartId") REFERENCES "SizeChart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
