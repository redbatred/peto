-- AlterTable
ALTER TABLE "Clinic" ADD COLUMN     "deliveryEtaMinutes" INTEGER,
ADD COLUMN     "deliveryFeeCents" INTEGER,
ADD COLUMN     "minOrderCents" INTEGER;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryFeeCents" INTEGER NOT NULL DEFAULT 0;
