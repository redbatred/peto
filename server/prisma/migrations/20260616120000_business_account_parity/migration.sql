-- Business account parity: email verification + per-category notification prefs.
ALTER TABLE "BusinessUser"
  ADD COLUMN "emailVerified"  BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "notifyMessages" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "notifyBookings" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "BusinessEmailVerification" (
  "id"             TEXT NOT NULL,
  "businessUserId" TEXT NOT NULL,
  "codeHash"       TEXT NOT NULL,
  "expiresAt"      TIMESTAMP(3) NOT NULL,
  "usedAt"         TIMESTAMP(3),
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BusinessEmailVerification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BusinessEmailVerification_businessUserId_idx" ON "BusinessEmailVerification"("businessUserId");

ALTER TABLE "BusinessEmailVerification" ADD CONSTRAINT "BusinessEmailVerification_businessUserId_fkey"
  FOREIGN KEY ("businessUserId") REFERENCES "BusinessUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
