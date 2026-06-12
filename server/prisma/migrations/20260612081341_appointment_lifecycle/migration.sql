-- AlterTable: new lifecycle columns. `updatedAt` is backfilled to CURRENT_TIMESTAMP
-- for existing rows via the column default; Prisma's @updatedAt manages it after.
ALTER TABLE "Appointment" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cancelledBy" TEXT,
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Data migration: the old `upcoming` status maps to the new `confirmed` state.
UPDATE "Appointment" SET "status" = 'confirmed' WHERE "status" = 'upcoming';
-- Backfill lifecycle timestamps so existing rows render a sensible timeline.
UPDATE "Appointment" SET "confirmedAt" = "createdAt" WHERE "status" = 'confirmed';
UPDATE "Appointment" SET "completedAt" = "createdAt" WHERE "status" = 'completed';

-- AlterTable
ALTER TABLE "Clinic" ADD COLUMN     "autoConfirm" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "AppointmentEvent" (
    "id" TEXT NOT NULL,
    "appointmentId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppointmentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppointmentEvent_appointmentId_createdAt_idx" ON "AppointmentEvent"("appointmentId", "createdAt");

-- CreateIndex
CREATE INDEX "Appointment_clinicId_status_idx" ON "Appointment"("clinicId", "status");

-- CreateIndex
CREATE INDEX "Appointment_status_startsAt_idx" ON "Appointment"("status", "startsAt");

-- AddForeignKey
ALTER TABLE "AppointmentEvent" ADD CONSTRAINT "AppointmentEvent_appointmentId_fkey" FOREIGN KEY ("appointmentId") REFERENCES "Appointment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
