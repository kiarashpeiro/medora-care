/**
 * Background jobs (cron): daily sales report, automated backups, housekeeping.
 * Wired via Next.js instrumentation (runs once per server process).
 * Timezone: Asia/Tehran by default, admin-configurable times.
 */
import cron from "node-cron";

const g = globalThis as unknown as { __jobsStarted?: boolean };

export function startJobs(): void {
  if (g.__jobsStarted) return;
  g.__jobsStarted = true;

  const tz = "Asia/Tehran";

  const cronFor = (hhmm: string, fallback: string): string => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm ?? "");
    if (!m) return fallback;
    return `${Number(m[2])} ${Number(m[1])} * * *`;
  };

  // Housekeeping every 30 min: OTP/carts/rate-limits/stale pending orders
  cron.schedule("*/30 * * * *", async () => {
    try {
      const { cleanupOtpChallenges } = await import("@/lib/otp");
      const { cleanupRateLimits } = await import("@/lib/rate-limit");
      const { expireStalePendingOrders } = await import("@/lib/checkout");
      await Promise.all([cleanupOtpChallenges(), cleanupRateLimits(), expireStalePendingOrders(120)]);
    } catch (e) {
      console.error("[jobs] cleanup failed", e);
    }
  }, { timezone: tz });

  // Daily backup (admin-configurable time, default 03:00 Tehran)
  (async () => {
    try {
      const { getSettings } = await import("@/lib/settings");
      const s = await getSettings();
      const expr = cronFor(String(s["backup.time"] ?? "03:00"), "0 3 * * *");
      cron.schedule(expr, async () => {
        try {
          const { runBackup } = await import("@/lib/backups");
          const all = await getSettings();
          if (all["backup.enabled"]) await runBackup("scheduled daily");
        } catch (e) {
          console.error("[jobs] backup failed", e);
        }
      }, { timezone: tz });
    } catch { /* defaults already handled below */ }
  })();

  // Daily sales report email (admin-configurable, default 23:30 Tehran)
  (async () => {
    try {
      const { getSettings } = await import("@/lib/settings");
      const s = await getSettings();
      const expr = cronFor(String(s["email.dailyReportTime"] ?? "23:30"), "30 23 * * *");
      cron.schedule(expr, async () => {
        try {
          const { maybeSendDailyReport } = await import("@/lib/reports");
          await maybeSendDailyReport();
        } catch (e) {
          console.error("[jobs] daily report failed", e);
        }
      }, { timezone: tz });
    } catch { /* non-fatal */ }
  })();

  console.log("[jobs] background jobs scheduled (Asia/Tehran)");
}
