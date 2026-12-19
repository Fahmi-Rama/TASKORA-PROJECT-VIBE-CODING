import { getState, setSelectedDateKey } from "../../core/store.js";
import { escapeHtml, formatDisplayDateTime } from "../../utils/helpers.js";

function toDateKeyInTimezone(isoOrDate, timeZone = "Asia/Jakarta") {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(d);
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

function formatDateKeyToString(utcDate) {
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utcDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getMonthGridDays(anchorDateKey) {
  const anchor = parseDateKey(anchorDateKey);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();

  const firstOfMonth = new Date(Date.UTC(year, month, 1, 12, 0, 0));
  const lastOfMonth = new Date(Date.UTC(year, month + 1, 0, 12, 0, 0));

  // Mulai minggu pada Senin (0=Min -> geser ke 6)
  const startWeekday = (firstOfMonth.getUTCDay() + 6) % 7;
  const gridStart = new Date(firstOfMonth);
  gridStart.setUTCDate(firstOfMonth.getUTCDate() - startWeekday);

  const endWeekday = (lastOfMonth.getUTCDay() + 6) % 7;
  const gridEnd = new Date(lastOfMonth);
  gridEnd.setUTCDate(lastOfMonth.getUTCDate() + (6 - endWeekday));

  const days = [];
  const cursor = new Date(gridStart);
  while (cursor <= gridEnd) {
    days.push({
      dateKey: formatDateKeyToString(cursor),
      dayNumber: cursor.getUTCDate(),
      inCurrentMonth: cursor.getUTCMonth() === month,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

function getWeekDays(anchorDateKey) {
  const anchor = parseDateKey(anchorDateKey);
  const weekday = (anchor.getUTCDay() + 6) % 7;
  const monday = new Date(anchor);
  monday.setUTCDate(anchor.getUTCDate() - weekday);

  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(monday);
    d.setUTCDate(monday.getUTCDate() + i);
    days.push({
      dateKey: formatDateKeyToString(d),
      dayNumber: d.getUTCDate(),
      weekdayShort: new Intl.DateTimeFormat("id-ID", {
        weekday: "short",
        timeZone: "Asia/Jakarta",
      }).format(d),
    });
  }
  return days;
}

export function initCalendarView({ onInspectTask } = {}) {
  const container = document.getElementById("view-calendar");
  if (!container) return () => {};

  let viewMode = "monthly"; // "monthly" | "weekly"

  function render() {
    const { tasks, reminders, selectedDateKey } = getState();
    const activeKey = selectedDateKey || toDateKeyInTimezone(new Date());
    const todayKey = toDateKeyInTimezone(new Date());

    const deadlineTaskIdsByDate = new Map();
    tasks.forEach((task) => {
      if (!task.deadline) return;
      const key = toDateKeyInTimezone(task.deadline);
      if (!key) return;
      if (!deadlineTaskIdsByDate.has(key)) deadlineTaskIdsByDate.set(key, []);
      deadlineTaskIdsByDate.get(key).push(task);
    });

    const reminderDates = new Set();
    reminders.forEach((rem) => {
      if (!rem || rem.enabled === false || rem.deliveryStatus === "Cancelled") return;
      const key = toDateKeyInTimezone(rem.scheduledAt);
      if (key) reminderDates.add(key);
    });

    const anchorUtc = parseDateKey(activeKey);
    const monthTitle = new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(anchorUtc);

    const selectedLabel = new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(anchorUtc);

    const dayTasks = deadlineTaskIdsByDate.get(activeKey) || [];
    const dayHasReminder = reminderDates.has(activeKey);

    let calendarGridHtml = "";
    if (viewMode === "monthly") {
      const days = getMonthGridDays(activeKey);
      calendarGridHtml = `
        <div class="cal-weekdays" aria-hidden="true">
          <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
        </div>
        <div class="cal-month-grid">
          ${days
            .map((d) => {
              const hasDeadline = deadlineTaskIdsByDate.has(d.dateKey);
              const hasReminder = reminderDates.has(d.dateKey);
              const isSelected = d.dateKey === activeKey;
              const isToday = d.dateKey === todayKey;

              return `
                <button
                  type="button"
                  class="cal-day-cell ${d.inCurrentMonth ? "" : "is-outside"} ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}"
                  data-cal-date="${escapeHtml(d.dateKey)}"
                >
                  <span class="cal-day-cell__num">${d.dayNumber}</span>
                  <span class="cal-indicators">
                    ${hasDeadline ? '<span class="cal-dot cal-dot--deadline" title="Ada deadline"></span>' : ""}
                    ${hasReminder ? '<span class="cal-dot cal-dot--reminder" title="Ada reminder"></span>' : ""}
                  </span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    } else {
      const weekDays = getWeekDays(activeKey);
      calendarGridHtml = `
        <div class="cal-week-grid">
          ${weekDays
            .map((d) => {
              const count = (deadlineTaskIdsByDate.get(d.dateKey) || []).length;
              const hasReminder = reminderDates.has(d.dateKey);
              const isSelected = d.dateKey === activeKey;
              const isToday = d.dateKey === todayKey;

              return `
                <button
                  type="button"
                  class="cal-week-card ${isSelected ? "is-selected" : ""} ${isToday ? "is-today" : ""}"
                  data-cal-date="${escapeHtml(d.dateKey)}"
                >
                  <span class="cal-week-card__day">${escapeHtml(d.weekdayShort)}</span>
                  <strong class="cal-week-card__num">${d.dayNumber}</strong>
                  <span class="cal-week-card__meta">
                    ${count > 0 ? `${count} tugas` : "Kosong"}
                    ${hasReminder ? " • 🔔" : ""}
                  </span>
                </button>
              `;
            })
            .join("")}
        </div>
      `;
    }

    container.innerHTML = `
      <div class="calendar-layout">
        <div class="panel glass-card">
          <div class="panel__header">
            <div>
              <h2 class="panel__title">Calendar</h2>
              <p class="panel__subtitle">${escapeHtml(monthTitle)} • Indikator deadline &amp; reminder</p>
            </div>

            <div class="cal-mode-switch" role="group" aria-label="Mode tampilan kalender">
              <button
                type="button"
                class="btn btn--xs ${viewMode === "monthly" ? "btn--primary" : "btn--secondary"}"
                data-cal-mode="monthly"
              >
                Monthly
              </button>
              <button
                type="button"
                class="btn btn--xs ${viewMode === "weekly" ? "btn--primary" : "btn--secondary"}"
                data-cal-mode="weekly"
              >
                Weekly
              </button>
            </div>
          </div>

          <div class="cal-legend">
            <span class="cal-legend__item"><span class="cal-dot cal-dot--deadline"></span> Deadline</span>
            <span class="cal-legend__item"><span class="cal-dot cal-dot--reminder"></span> Reminder</span>
          </div>

          ${calendarGridHtml}
        </div>

        <div class="panel glass-card">
          <div class="panel__header">
            <div>
              <h3 class="panel__title">Daily Task List</h3>
              <p class="panel__subtitle">${escapeHtml(selectedLabel)}</p>
            </div>
            ${dayHasReminder ? '<span class="badge badge--mint">Reminder aktif</span>' : ""}
          </div>

          <div class="task-list">
            ${
              dayTasks.length > 0
                ? dayTasks
                    .map(
                      (t) => `
                        <article class="task-card glass-subcard">
                          <div class="task-card__top">
                            <span class="tag tag--category">${escapeHtml(t.category)}</span>
                            <span class="task-card__id">${escapeHtml(formatDisplayDateTime(t.deadline))}</span>
                          </div>
                          <button type="button" class="task-card__title-btn" data-cal-inspect="${escapeHtml(t.id)}">
                            ${escapeHtml(t.title)}
                          </button>
                          <div class="task-card__context">
                            <span>Status: ${escapeHtml(t.status)}</span>
                            <span>Prioritas: ${escapeHtml(t.priority)}</span>
                          </div>
                        </article>
                      `
                    )
                    .join("")
                : `<div class="empty-state">
                    <p class="empty-state__title">Tidak ada deadline pada tanggal ini</p>
                    <p class="empty-state__desc">Pilih tanggal lain pada kalender untuk melihat tugas pada hari tersebut.</p>
                  </div>`
            }
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-cal-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        viewMode = btn.dataset.calMode;
        render();
      });
    });

    container.querySelectorAll("[data-cal-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setSelectedDateKey(btn.dataset.calDate);
      });
    });

    container.querySelectorAll("[data-cal-inspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        onInspectTask?.(btn.dataset.calInspect);
      });
    });
  }

  render();
  return render;
}