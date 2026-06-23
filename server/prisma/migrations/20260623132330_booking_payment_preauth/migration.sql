/*
  Warnings:

  - You are about to drop the column `paidAt` on the `BookingPayment` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "BookingPayment" DROP COLUMN "paidAt",
ADD COLUMN     "capturedAt" TIMESTAMP(3),
ADD COLUMN     "heldAt" TIMESTAMP(3),
ADD COLUMN     "providerCardId" TEXT,
ADD COLUMN     "providerPreauthId" TEXT,
ADD COLUMN     "providerRefundId" TEXT,
ADD COLUMN     "refundedAt" TIMESTAMP(3),
ADD COLUMN     "releasedAt" TIMESTAMP(3);
