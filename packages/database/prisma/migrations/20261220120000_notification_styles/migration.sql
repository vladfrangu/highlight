-- The enum is now shared by servers and users
ALTER TYPE "GuildNotificationStyle" RENAME TO "NotificationStyle";

-- AlterEnum
ALTER TYPE "NotificationStyle" ADD VALUE 'LINK_ONLY';

-- NULL means the user follows the server's style
ALTER TABLE "users" ADD COLUMN "notification_style" "NotificationStyle";
