-- Per-category push preferences for pet owners.
ALTER TABLE "User"
  ADD COLUMN "notifyMessages" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "notifyBookings" BOOLEAN NOT NULL DEFAULT true;
