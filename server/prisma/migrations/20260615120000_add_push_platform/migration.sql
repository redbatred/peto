-- Per-device platform so chat pushes can be tailored: Android uses data-only +
-- locally-presented notifications to show inline reply / mark-as-read actions in
-- the background; iOS renders remote-push actions natively.
ALTER TABLE "PushToken" ADD COLUMN "platform" TEXT;
ALTER TABLE "BusinessUser" ADD COLUMN "pushPlatform" TEXT;
