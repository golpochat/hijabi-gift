-- Cost snapshot on sold lines, plus the shop expense book.
ALTER TABLE "OrderItem" ADD COLUMN "unitCostCents" INTEGER;

CREATE TYPE "ExpenseLayer" AS ENUM ('FULFILMENT', 'OPERATING', 'CAPITAL');
CREATE TYPE "VatTreatment" AS ENUM ('IN_COST', 'RECLAIMABLE', 'REVIEW');

CREATE TABLE "ExpenseCategory" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "layer" "ExpenseLayer" NOT NULL,
    "builtIn" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ExpenseCategory_slug_key" ON "ExpenseCategory"("slug");

CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "incurredOn" DATE NOT NULL,
    "categoryId" TEXT NOT NULL,
    "payee" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "vatCents" INTEGER NOT NULL DEFAULT 0,
    "vatTreatment" "VatTreatment" NOT NULL DEFAULT 'IN_COST',
    "spreadMonths" INTEGER,
    "note" TEXT,
    "createdById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Expense_incurredOn_idx" ON "Expense"("incurredOn");
CREATE INDEX "Expense_categoryId_idx" ON "Expense"("categoryId");

ALTER TABLE "Expense" ADD CONSTRAINT "Expense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
