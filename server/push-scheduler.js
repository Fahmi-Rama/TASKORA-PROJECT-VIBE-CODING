/**
 * KERANGKA BACKEND SCHEDULER & WEB PUSH — TASKORA
 * Jalankan di server Node.js terpisah (bukan di browser) dengan:
 * - PostgreSQL (tabel tasks, reminders, push_subscriptions)
 * - web-push (VAPID keys di environment variable)
 * - Scheduler server (cron / worker)
 *
 * Alur:
 * Reminder Pending & scheduledAt <= now -> Web Push Service -> Service Worker -> Device Notification
 */

export async function dispatchDuePushReminders({
  reminderRepo,
  subscriptionRepo,
  webPushClient,
  now = new Date(),
}) {
  const dueReminders = await reminderRepo.findDuePending(now.toISOString());

  for (const rem of dueReminders) {
    try {
      // Cegah pengiriman ganda dengan lock/claim atomik di database
      const claimed = await reminderRepo.claimForDelivery(rem.id);
      if (!claimed) continue;

      const subscriptions = await subscriptionRepo.getActiveByUser(rem.userId);
      const payload = JSON.stringify({
        title: `TASKORA — ${rem.taskTitle}`,
        body: `Pengingat tugas (${rem.category} • ${rem.priority})`,
        tag: rem.id,
        url: "./",
      });

      let sentCount = 0;
      for (const sub of subscriptions) {
        try {
          await webPushClient.sendNotification(sub, payload);
          sentCount += 1;
        } catch (err) {
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await subscriptionRepo.remove(sub.id);
          }
        }
      }

      await reminderRepo.markStatus(
        rem.id,
        sentCount > 0 ? "Sent" : "Failed",
        sentCount > 0 ? new Date().toISOString() : null
      );
    } catch (error) {
      await reminderRepo.markStatus(rem.id, "Failed", null);
    }
  }
}