-- AlterTable
ALTER TABLE "Clinic" ADD COLUMN     "description" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "openingHours" JSONB,
ADD COLUMN     "websiteUrl" TEXT;
