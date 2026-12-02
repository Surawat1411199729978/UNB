import { teamsChannel } from "@grok/agent-sdk/channels/teams";
import { handleQtCardAction } from "../lib/qt-decision.js";

/**
 * Teams channel for QT approval notifications.
 *
 * Credentials are written by:
 *   printf %s "$CLIENT_SECRET" | npx --yes "@grok/agent-sdk@0.7.6" channels teams init \
 *     --dir . --app-id <microsoft-app-id> --tenant-id <app-tenant-id>
 *
 * This file is kept as-is by `channels teams init` (it only fills .env.local).
 */
export default teamsChannel({
  welcome:
    "สวัสดีครับ บอทแจ้งอนุมัติใบเสนอราคา (QT) พร้อมใช้งาน — เมื่อมี QT รอเซ็น ระบบจะส่งการ์ดมาให้กดอนุมัติหรือปฏิเสธ",
  onCardAction: handleQtCardAction,
});
