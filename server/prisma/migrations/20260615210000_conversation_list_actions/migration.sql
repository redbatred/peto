-- Per-side conversation-list state (pin / mute / archive / mark-unread / clear).
ALTER TABLE "Conversation"
  ADD COLUMN "pinnedByUser"     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "pinnedByClinic"   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mutedByUser"      BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mutedByClinic"    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "archivedByUser"   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "archivedByClinic" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "unreadByUser"     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "unreadByClinic"   BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "clearedAtUser"    TIMESTAMP(3),
  ADD COLUMN "clearedAtClinic"  TIMESTAMP(3);
