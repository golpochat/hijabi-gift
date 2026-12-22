-- AlterTable
ALTER TABLE "Cart" ADD COLUMN "recoveryEmailSentAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "recoveryEmailSentAt" TIMESTAMP(3);
