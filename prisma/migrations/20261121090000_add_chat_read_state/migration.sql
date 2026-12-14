-- Track room and direct-message read state for unread badges.
ALTER TABLE "RoomMember" ADD COLUMN "lastReadAt" TIMESTAMP(3);
ALTER TABLE "DirectMessage" ADD COLUMN "readAt" TIMESTAMP(3);
CREATE INDEX "DirectMessage_receiverId_readAt_createdAt_idx" ON "DirectMessage"("receiverId", "readAt", "createdAt");
