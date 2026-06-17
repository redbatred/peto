-- Global app config (free mode + commission), a single row id = 1.
CREATE TABLE "AppConfig" (
  "id"            INTEGER NOT NULL DEFAULT 1,
  "freeMode"      BOOLEAN NOT NULL DEFAULT false,
  "commissionPct" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "updatedAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppConfig_pkey" PRIMARY KEY ("id")
);

INSERT INTO "AppConfig" ("id", "freeMode", "commissionPct", "updatedAt")
VALUES (1, false, 10, CURRENT_TIMESTAMP);
