-- AlterTable
ALTER TABLE "AppConfig" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Appointment" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "BusinessUser" ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'en';
