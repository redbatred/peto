CREATE TABLE "BusinessPasswordReset" (
    "id" TEXT NOT NULL,
    "businessUserId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BusinessPasswordReset_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BusinessPasswordReset_businessUserId_idx" ON "BusinessPasswordReset"("businessUserId");
ALTER TABLE "BusinessPasswordReset" ADD CONSTRAINT "BusinessPasswordReset_businessUserId_fkey" FOREIGN KEY ("businessUserId") REFERENCES "BusinessUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;
