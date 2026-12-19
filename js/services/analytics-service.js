import { CATEGORIES, STATUSES, PRIORITIES, DEFAULT_TIMEZONE } from "../core/constants.js";
import { isTaskOverdue } from "./task-service.js";

function toDateKeyInTimezone(isoOrDate, timeZone = DEFAULT_TIMEZONE) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(d);
}

export function computeAnalytics(tasks = [], timeZone = DEFAULT_TIMEZONE) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.status === "Completed").length;
  const submitted = tasks.filter((t) => t.status === "Submitted").length;
  const inProgress = tasks.filter((t) => t.status === "In Progress").length;
  const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  // Distribusi Kategori
  const byCategory = CATEGORIES.map((cat) => {
    const count = tasks.filter((t) => t.category === cat.value).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      key: cat.value,
      label: cat.label,
      count,
      percentage: pct,
    };
  });

  // Distribusi Status (Submitted dan Completed terpisah)
  const byStatus = STATUSES.map((st) => {
    const count = tasks.filter((t) => t.status === st.value).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      key: st.value,
      label: st.label,
      count,
      percentage: pct,
    };
  });

  // Distribusi Prioritas
  const byPriority = PRIORITIES.map((pr) => {
    const count = tasks.filter((t) => t.priority === pr.value).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;
    return {
      key: pr.value,
      label: pr.label,
      count,
      percentage: pct,
    };
  });

  // Grafik Aktivitas: Penyelesaian 7 hari terakhir
  const today = new Date();
  const completedCountByDay = new Map();

  tasks.forEach((t) => {
    if (t.status !== "Completed") return;
    const stamp = t.completedAt || t.updatedAt;
    if (!stamp) return;
    const key = toDateKeyInTimezone(stamp, timeZone);
    if (!key) return;
    completedCountByDay.set(key, (completedCountByDay.get(key) || 0) + 1);
  });

  const last7DaysActivity = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = toDateKeyInTimezone(d, timeZone);
    const label = new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
      timeZone,
    }).format(d);
    last7DaysActivity.push({
      dateKey: key,
      label,
      count: completedCountByDay.get(key) || 0,
    });
  }

  const maxDailyCount = Math.max(1, ...last7DaysActivity.map((d) => d.count));

  // Riwayat Penyelesaian terbaru
  const recentCompleted = tasks
    .filter((t) => t.status === "Completed")
    .sort(
      (a, b) =>
        new Date(b.completedAt || b.updatedAt || 0) -
        new Date(a.completedAt || a.updatedAt || 0)
    )
    .slice(0, 8);

  return {
    summary: {
      total,
      completed,
      submitted,
      inProgress,
      overdue,
      completionRate,
    },
    byCategory,
    byStatus,
    byPriority,
    last7DaysActivity,
    maxDailyCount,
    recentCompleted,
  };
}