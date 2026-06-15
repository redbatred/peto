-- WhatsApp-parity chat: edit, delete (for-everyone + for-me), forward, star, reactions.
ALTER TABLE "Message" ADD COLUMN "editedAt" TIMESTAMP(3);
ALTER TABLE "Message" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Message" ADD COLUMN "hiddenForUser" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN "hiddenForClinic" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN "forwarded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN "starredByUser" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Message" ADD COLUMN "starredByClinic" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "MessageReaction" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "senderType" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MessageReaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MessageReaction_messageId_senderType_key" ON "MessageReaction"("messageId", "senderType");
CREATE INDEX "MessageReaction_messageId_idx" ON "MessageReaction"("messageId");
ALTER TABLE "MessageReaction" ADD CONSTRAINT "MessageReaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "Message"("id") ON DELETE CASCADE ON UPDATE CASCADE;
