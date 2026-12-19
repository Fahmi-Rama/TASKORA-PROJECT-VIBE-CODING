import { getState } from "../../core/store.js";
import { computeAnalytics } from "../../services/analytics-service.js";
import { escapeHtml, formatDisplayDateTime } from "../../utils/helpers.js";

export function initAnalyticsView({ onInspectTask } = {}) {
  const container = document.getElementById("view-analytics");
  if (!container) return () => {};

  function render() {
    const { tasks } = getState();
    const data = computeAnalytics(tasks);
    const { summary, byCategory, byStatus, last7DaysActivity, maxDailyCount, recentCompleted } = data;

    const activityBarsHtml = last7DaysActivity
      .map((day) => {
        const heightPct = day.count > 0 ? Math.max(14, Math.round((day.count / maxDailyCount) * 100)) : 4;
        const isPeak = day.count > 0 && day.count === maxDailyCount;
        return `
          <div class="activity-col" title="${escapeHtml(day.dateKey)}: ${day.count} selesai">
            <span class="activity-col__value">${day.count}</span>
            <div class="activity-col__track">
              <div
                class="activity-col__bar ${isPeak ? "is-peak" : ""}"
                style="height: ${heightPct}%;"
              ></div>
            </div>
            <span class="activity-col__label">${escapeHtml(day.label)}</span>
          </div>
        `;
      })
      .join("");

    const categoryRowsHtml = byCategory
      .map(
        (item) => `
          <div class="dist-row">
            <div class="dist-row__header">
              <span class="dist-row__label">${escapeHtml(item.label)}</span>
              <span class="dist-row__meta">${item.count} tugas (${item.percentage}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-track__fill" style="width: ${item.percentage}%;"></div>
            </div>
          </div>
        `
      )
      .join("");

    const statusRowsHtml = byStatus
      .map(
        (item) => `
          <div class="dist-row">
            <div class="dist-row__header">
              <span class="dist-row__label">${escapeHtml(item.label)}</span>
              <span class="dist-row__meta">${item.count} tugas (${item.percentage}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-track__fill dist-fill--${escapeHtml(item.key.toLowerCase().replaceAll(" ", "-"))}" style="width: ${item.percentage}%;"></div>
            </div>
          </div>
        `
      )
      .join("");

    container.innerHTML = `
      <div class="analytics-layout">
        <div class="panel glass-card">
          <div class="panel__header">
            <div>
              <h2 class="panel__title">Analytics &amp; Productivity</h2>
              <p class="panel__subtitle">Dihitung langsung dari data tugas nyata di IndexedDB</p>
            </div>
            <span class="badge badge--mint">Phase 07</span>
          </div>

          <div class="stats-grid analytics-stats-grid">
            <article class="stat-card glass-subcard">
              <span class="stat-card__label">Total Tugas</span>
              <p class="stat-card__value">${summary.total}</p>
            </article>

            <article class="stat-card glass-subcard">
              <span class="stat-card__label">Completed</span>
              <p class="stat-card__value">${summary.completed}</p>
            </article>

            <article class="stat-card glass-subcard">
              <span class="stat-card__label">In Progress</span>
              <p class="stat-card__value">${summary.inProgress}</p>
            </article>

            <article class="stat-card glass-subcard">
              <span class="stat-card__label">Overdue</span>
              <p class="stat-card__value">${summary.overdue}</p>
            </article>
          </div>

          <div class="completion-banner glass-subcard">
            <div>
              <span class="detail-label">Completion Rate</span>
              <p class="panel__note">Hanya menghitung status <strong>Completed</strong> (terpisah dari <strong>Submitted</strong>).</p>
            </div>
            <strong class="completion-banner__rate">${summary.completionRate}%</strong>
          </div>
        </div>

        <div class="analytics-grid">
          <article class="panel glass-card">
            <div class="panel__header">
              <div>
                <h3 class="panel__title">Grafik Aktivitas (7 Hari)</h3>
                <p class="panel__subtitle">Jumlah tugas yang diselesaikan per hari</p>
              </div>
            </div>
            <div class="activity-chart" role="img" aria-label="Grafik batang tugas selesai 7 hari terakhir">
              ${activityBarsHtml}
            </div>
          </article>

          <article class="panel glass-card">
            <div class="panel__header">
              <div>
                <h3 class="panel__title">Distribusi Kategori</h3>
                <p class="panel__subtitle">Sebaran beban tugas berdasarkan kategori utama</p>
              </div>
            </div>
            <div class="dist-list">
              ${categoryRowsHtml}
            </div>
          </article>

          <article class="panel glass-card">
            <div class="panel__header">
              <div>
                <h3 class="panel__title">Distribusi Status</h3>
                <p class="panel__subtitle">Proporsi Inbox, To Do, In Progress, Submitted &amp; Completed</p>
              </div>
            </div>
            <div class="dist-list">
              ${statusRowsHtml}
            </div>
          </article>

          <article class="panel glass-card">
            <div class="panel__header">
              <div>
                <h3 class="panel__title">Riwayat Penyelesaian</h3>
                <p class="panel__subtitle">Daftar tugas terakhir yang berstatus Completed</p>
              </div>
            </div>
            ${
              recentCompleted.length > 0
                ? `<div class="history-list">
                    ${recentCompleted
                      .map(
                        (t) => `
                          <div class="history-row">
                            <button type="button" class="task-card__title-btn" data-analytics-inspect="${escapeHtml(t.id)}">
                              ${escapeHtml(t.title)}
                            </button>
                            <span class="task-card__id">
                              ${escapeHtml(formatDisplayDateTime(t.completedAt || t.updatedAt))}
                            </span>
                          </div>
                        `
                      )
                      .join("")}
                  </div>`
                : `<div class="empty-state">
                    <p class="empty-state__title">Belum ada tugas selesai</p>
                    <p class="empty-state__desc">Ubah status tugas menjadi Completed agar muncul di riwayat penyelesaian.</p>
                  </div>`
            }
          </article>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-analytics-inspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        onInspectTask?.(btn.dataset.analyticsInspect);
      });
    });
  }

  render();
  return render;
}