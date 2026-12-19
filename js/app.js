import { eventBus } from "./core/event-bus.js";
import { getState, setActiveView, setSelectedTaskId } from "./core/store.js";
import { settingsRepository } from "./database/task-repository.js";
import { initAnalyticsView } from "./modules/analytics/analytics-view.js";

import {
  loadTasksFromDatabase,
  createTask,
  updateTask,
  getTaskById,
  computeTaskStats,
  getDeadlineRadarTasks,
  getOverdueTasks,
  getCompletedHistoryTasks,
} from "./services/task-service.js";
import {
  loadRemindersFromDatabase,
  checkDueRemindersWhileOpen,
} from "./services/reminder-service.js";
import {
  getSyncState,
  refreshSyncQueueCount,
  flushSyncQueue,
} from "./services/sync-service.js";
import {
  escapeHtml,
  formatDisplayDateTime,
  toDatetimeLocalValue,
  parseDatetimeLocalToIso,
} from "./utils/helpers.js";
import { initInboxView } from "./modules/inbox/inbox-view.js";
import { initTasksView } from "./modules/tasks/tasks-view.js";
import { initTaskDetailView } from "./modules/tasks/task-detail-view.js";
import { initCalendarView } from "./modules/calendar/calendar-view.js";
import { initBoardView } from "./modules/board/board-view.js";
import { initSettingsView } from "./modules/settings/settings-view.js";

const VIEW_IDS = [
  "dashboard",
  "inbox",
  "tasks",
  "calendar",
  "board",
  "analytics",
  "settings",
];

let currentEditingId = null;
let deferredInstallPrompt = null;

function getTimeGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 4 && hour < 11) return "Selamat pagi";
  if (hour >= 11 && hour < 15) return "Selamat siang";
  if (hour >= 15 && hour < 18) return "Selamat sore";
  return "Selamat malam";
}

function formatCurrentDate(date = new Date(), timeZone = "Asia/Jakarta") {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone,
    }).format(date);
  } catch {
    return date.toLocaleDateString("id-ID");
  }
}

async function initHeaderMeta() {
  const now = new Date();
  const greetingEl = document.querySelector("[data-greeting]");
  const dateEl = document.querySelector("[data-current-date]");
  const profileNameEl = document.querySelector(".profile-chip__name");
  const avatarEl = document.querySelector(".profile-chip__avatar");

  let timeZone = "Asia/Jakarta";
  let profileName = "Pengguna";

  try {
    const settings = await settingsRepository.get();
    if (settings?.defaultTimezone) timeZone = settings.defaultTimezone;
    if (settings?.preferences?.profileName) profileName = settings.preferences.profileName;
  } catch {
    // Gunakan nilai default jika database belum siap
  }

  if (greetingEl) greetingEl.textContent = getTimeGreeting(now);
  if (dateEl) dateEl.textContent = formatCurrentDate(now, timeZone);
  if (profileNameEl) profileNameEl.textContent = profileName;
  if (avatarEl) avatarEl.textContent = profileName.charAt(0).toUpperCase() || "U";
}

function renderPwaStatusBar(syncState = getSyncState()) {
  const dotEl = document.querySelector("[data-network-dot]");
  const labelEl = document.querySelector("[data-network-label]");
  const queueEl = document.querySelector("[data-sync-queue-text]");
  const installBtn = document.querySelector("[data-install-pwa]");

  const online = syncState.isOnline;
  if (dotEl) dotEl.classList.toggle("is-offline", !online);
  if (labelEl) labelEl.textContent = online ? "Online" : "Offline (Mode Lokal Aktif)";
  if (queueEl) {
    queueEl.textContent = syncState.isFlushing
      ? "Menyinkronkan antrean..."
      : `Antrean sync: ${syncState.pendingCount}`;
  }
  if (installBtn) installBtn.hidden = !deferredInstallPrompt;
}

async function r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8() {
  const installBtn = document.querySelector("[data-install-pwa]");

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    renderPwaStatusBar();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    renderPwaStatusBar();
  });

  installBtn?.addEventListener("click", async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    renderPwaStatusBar();
  });

  window.addEventListener("online", async () => {
    renderPwaStatusBar();
    await flushSyncQueue();
  });

  window.addEventListener("offline", async () => {
    await refreshSyncQueueCount();
    renderPwaStatusBar();
  });

  eventBus.on("sync:status", (state) => renderPwaStatusBar(state));

  await refreshSyncQueueCount();
  renderPwaStatusBar();

  if ("serviceWorker" in navigator) {
    try {
      await navigator.serviceWorker.register("./sw.js", { scope: "./" });
    } catch (error) {
      console.error("[TASKORA] Gagal mendaftarkan Service Worker:", error);
    }
  }

  if (typeof navigator !== "undefined" && navigator.onLine) {
    await flushSyncQueue();
  }
}

function syncNavigationUI(targetView) {
  if (!VIEW_IDS.includes(targetView)) return;

  const shell = document.querySelector(".app-shell");
  const toggleDrawerBtn = document.querySelector("[data-toggle-drawer]");
  const backdrop = document.querySelector("[data-close-drawer]");
  const viewTriggers = document.querySelectorAll("[data-view]");
  const sections = document.querySelectorAll(".view-section");

  sections.forEach((section) => {
    section.classList.toggle("is-active", section.id === `view-${targetView}`);
  });

  viewTriggers.forEach((trigger) => {
    const isMatch = trigger.dataset.view === targetView;
    if (trigger.classList.contains("nav-item") || trigger.classList.contains("bottom-nav-item")) {
      trigger.classList.toggle("is-active", isMatch);
      if (isMatch) trigger.setAttribute("aria-current", "page");
      else trigger.removeAttribute("aria-current");
    }
  });

  if (shell) shell.dataset.sidebarOpen = "false";
  if (toggleDrawerBtn) toggleDrawerBtn.setAttribute("aria-expanded", "false");
  if (backdrop) backdrop.hidden = true;
}

function initNavigation() {
  const shell = document.querySelector(".app-shell");
  const toggleDrawerBtn = document.querySelector("[data-toggle-drawer]");
  const backdrop = document.querySelector("[data-close-drawer]");
  const viewTriggers = document.querySelectorAll("[data-view]");

  toggleDrawerBtn?.addEventListener("click", () => {
    const nextOpen = shell?.dataset.sidebarOpen !== "true";
    if (shell) shell.dataset.sidebarOpen = String(nextOpen);
    if (toggleDrawerBtn) toggleDrawerBtn.setAttribute("aria-expanded", String(nextOpen));
    if (backdrop) backdrop.hidden = !nextOpen;
  });

  backdrop?.addEventListener("click", () => {
    if (shell) shell.dataset.sidebarOpen = "false";
    if (toggleDrawerBtn) toggleDrawerBtn.setAttribute("aria-expanded", "false");
    backdrop.hidden = true;
  });

  viewTriggers.forEach((trigger) => {
    trigger.addEventListener("click", () => setActiveView(trigger.dataset.view));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (shell) shell.dataset.sidebarOpen = "false";
      if (toggleDrawerBtn) toggleDrawerBtn.setAttribute("aria-expanded", "false");
      if (backdrop) backdrop.hidden = true;
    }
  });

  eventBus.on("view:changed", syncNavigationUI);
}

function renderDashboard() {
  const { tasks } = getState();
  const stats = computeTaskStats(tasks);

  const statTotal = document.querySelector('[data-stat="total"]');
  const statInProgress = document.querySelector('[data-stat="in-progress"]');
  const statDueToday = document.querySelector('[data-stat="due-today"]');
  const statCompleted = document.querySelector('[data-stat="completed"]');

  if (statTotal) statTotal.textContent = String(stats.total);
  if (statInProgress) statInProgress.textContent = String(stats.inProgress);
  if (statDueToday) statDueToday.textContent = String(stats.dueToday);
  if (statCompleted) statCompleted.textContent = String(stats.completed);

  const progressLabel = document.querySelector("[data-progress-label]");
  const progressBar = document.querySelector("[data-progress-bar]");
  const progressFill = document.querySelector("[data-progress-fill]");

  if (progressLabel) progressLabel.textContent = `${stats.completionRate}%`;
  if (progressBar) progressBar.setAttribute("aria-valuenow", String(stats.completionRate));
  if (progressFill) progressFill.style.width = `${stats.completionRate}%`;

  const radarContainer = document.querySelector("[data-dashboard-radar]");
  if (radarContainer) {
    const radarTasks = getDeadlineRadarTasks(tasks, 72).slice(0, 4);
    radarContainer.innerHTML =
      radarTasks.length === 0
        ? `<div class="empty-state">
            <p class="empty-state__title">Tidak ada tenggat mendesak (72 jam)</p>
            <p class="empty-state__desc">Tugas dengan deadline dalam 3 hari ke depan akan muncul di radar ini.</p>
          </div>`
        : `<div class="task-list">
            ${radarTasks
              .map(
                (t) => `
                  <article class="task-card glass-subcard">
                    <div class="task-card__top">
                      <span class="tag tag--priority-high">${escapeHtml(t.priority)}</span>
                      <span class="task-card__id">${escapeHtml(formatDisplayDateTime(t.deadline))}</span>
                    </div>
                    <button type="button" class="task-card__title-btn" data-dash-inspect="${escapeHtml(t.id)}">
                      ${escapeHtml(t.title)}
                    </button>
                  </article>
                `
              )
              .join("")}
          </div>`;
  }

  const overdueTasks = getOverdueTasks(tasks);
  const overdueBadge = document.querySelector("[data-overdue-count]");
  if (overdueBadge) overdueBadge.textContent = String(overdueTasks.length);

  const overdueContainer = document.querySelector("[data-dashboard-overdue]");
  if (overdueContainer) {
    overdueContainer.innerHTML =
      overdueTasks.length === 0
        ? `<div class="empty-state">
            <p class="empty-state__title">Tidak ada tugas overdue</p>
            <p class="empty-state__desc">Semua tenggat tugas masih terpantau aman.</p>
          </div>`
        : `<div class="task-list">
            ${overdueTasks
              .slice(0, 4)
              .map(
                (t) => `
                  <article class="task-card glass-subcard">
                    <div class="task-card__top">
                      <span class="tag tag--overdue">Overdue • ${escapeHtml(t.status)}</span>
                      <span class="task-card__id">${escapeHtml(formatDisplayDateTime(t.deadline))}</span>
                    </div>
                    <button type="button" class="task-card__title-btn" data-dash-inspect="${escapeHtml(t.id)}">
                      ${escapeHtml(t.title)}
                    </button>
                  </article>
                `
              )
              .join("")}
          </div>`;
  }

  const recentContainer = document.querySelector("[data-dashboard-recent]");
  if (recentContainer) {
    const recent = [...tasks]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 4);

    recentContainer.innerHTML =
      recent.length === 0
        ? `<div class="empty-state">
            <p class="empty-state__title">Belum ada tugas tercatat</p>
            <p class="empty-state__desc">Gunakan tombol Quick Add di atas untuk membuat tugas pertama kamu.</p>
          </div>`
        : `<div class="task-list">
            ${recent
              .map(
                (t) => `
                  <article class="task-card glass-subcard">
                    <div class="task-card__top">
                      <span class="tag">${escapeHtml(t.status)}</span>
                      <span class="task-card__id">${escapeHtml(t.category)}</span>
                    </div>
                    <button type="button" class="task-card__title-btn" data-dash-inspect="${escapeHtml(t.id)}">
                      ${escapeHtml(t.title)}
                    </button>
                  </article>
                `
              )
              .join("")}
          </div>`;
  }

  const historyContainer = document.querySelector("[data-dashboard-history]");
  if (historyContainer) {
    const completedHistory = getCompletedHistoryTasks(tasks).slice(0, 5);
    historyContainer.innerHTML =
      completedHistory.length === 0
        ? `<div class="empty-state">
            <p class="empty-state__title">Belum ada riwayat selesai</p>
            <p class="empty-state__desc">Tugas yang berstatus Completed akan tercatat di sini.</p>
          </div>`
        : `<div class="history-list">
            ${completedHistory
              .map(
                (t) => `
                  <div class="history-row">
                    <button type="button" class="task-card__title-btn" data-dash-inspect="${escapeHtml(t.id)}">
                      ${escapeHtml(t.title)}
                    </button>
                    <span class="task-card__id">
                      ${escapeHtml(formatDisplayDateTime(t.completedAt || t.updatedAt))}
                    </span>
                  </div>
                `
              )
              .join("")}
          </div>`;
  }

  document.querySelectorAll("[data-dash-inspect]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setSelectedTaskId(btn.dataset.dashInspect);
      setActiveView("dashboard");
    });
  });
}

function initTaskEditorDialog() {
  const dialog = document.getElementById("task-editor-dialog");
  const form = dialog?.querySelector("[data-task-editor-form]");
  const heading = dialog?.querySelector("[data-editor-heading]");
  if (!dialog || !form || typeof dialog.showModal !== "function") {
    return { openCreate: () => {}, openEdit: () => {} };
  }

  function clearErrors() {
    form.querySelectorAll("[data-error]").forEach((el) => {
      el.textContent = "";
      el.hidden = true;
    });
  }

  function showErrors(errors = {}) {
    clearErrors();
    Object.entries(errors).forEach(([field, message]) => {
      const el = form.querySelector(`[data-error="${field}"]`);
      if (el) {
        el.textContent = message;
        el.hidden = false;
      }
    });
  }

  function openCreate() {
    currentEditingId = null;
    form.reset();
    clearErrors();
    if (heading) heading.textContent = "Tambah Tugas";
    dialog.showModal();
  }

  function openEdit(taskId) {
    const task = getTaskById(taskId);
    if (!task) return;

    currentEditingId = task.id;
    clearErrors();
    if (heading) heading.textContent = `Edit Tugas (${task.id})`;

    form.elements.title.value = task.title ?? "";
    form.elements.category.value = task.category ?? "Uncategorized";
    form.elements.priority.value = task.priority ?? "Medium";
    form.elements.status.value = task.status ?? "Inbox";
    form.elements.deadline.value = toDatetimeLocalValue(task.deadline);
    form.elements.source.value = task.source ?? "";
    form.elements.subject.value = task.subject ?? "";
    form.elements.description.value = task.description ?? "";
    form.elements.notes.value = task.notes ?? "";

    dialog.showModal();
  }

  document.querySelectorAll("[data-open-quick-add]").forEach((btn) => {
    btn.addEventListener("click", openCreate);
  });

  dialog.querySelectorAll("[data-close-editor]").forEach((btn) => {
    btn.addEventListener("click", () => dialog.close());
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const existingTask = currentEditingId ? getTaskById(currentEditingId) : null;

    const payload = {
      title: form.elements.title.value,
      category: form.elements.category.value,
      priority: form.elements.priority.value,
      status: form.elements.status.value,
      deadline: parseDatetimeLocalToIso(form.elements.deadline.value),
      source: form.elements.source.value,
      subject: form.elements.subject.value,
      description: form.elements.description.value,
      notes: form.elements.notes.value,
      subtasks: existingTask?.subtasks ?? [],
      resources: existingTask?.resources ?? [],
    };

    const result = currentEditingId
      ? await updateTask(currentEditingId, payload)
      : await createTask(payload);

    if (!result.ok) {
      showErrors(result.errors);
      return;
    }

    dialog.close();
  });

  return { openCreate, openEdit };
}

document.addEventListener("DOMContentLoaded", async () => {
  await initHeaderMeta();
  initNavigation();

  const editor = initTaskEditorDialog();

  const renderInbox = initInboxView({
    onEditTask: (id) => editor.openEdit(id),
    onInspectTask: (id) => {
      setSelectedTaskId(id);
      setActiveView("dashboard");
    },
  });

  const renderTasks = initTasksView({
    onOpenCreate: () => editor.openCreate(),
    onEditTask: (id) => editor.openEdit(id),
    onInspectTask: (id) => {
      setSelectedTaskId(id);
      setActiveView("dashboard");
    },
  });

  const renderDetail = initTaskDetailView({
    onEditTask: (id) => editor.openEdit(id),
  });

  const renderCalendar = initCalendarView({
    onInspectTask: (id) => {
      setSelectedTaskId(id);
      setActiveView("dashboard");
    },
  });

  const renderBoard = initBoardView({
    onInspectTask: (id) => {
      setSelectedTaskId(id);
      setActiveView("dashboard");
    },
    onEditTask: (id) => editor.openEdit(id),
  });

  const renderSettings = initSettingsView({
    onDataRestored: async () => {
      await initHeaderMeta();
    },
  });

  const renderAnalytics = initAnalyticsView({
    onInspectTask: (id) => {
      setSelectedTaskId(id);
      setActiveView("dashboard");
    },
  });

  const refreshAll = () => {
    renderDashboard();
    renderInbox();
    renderTasks();
    renderDetail();
    renderCalendar();
    renderBoard();
    renderAnalytics();
  };

  eventBus.on("tasks:changed", refreshAll);
  eventBus.on("reminders:changed", () => {
    renderDetail();
    renderCalendar();
  });
  eventBus.on("calendar:date-selected", renderCalendar);
  eventBus.on("task:selected", renderDetail);

  try {
    await loadTasksFromDatabase();
    await loadRemindersFromDatabase();
  } catch (error) {
    console.error("[TASKORA] Gagal memuat data dari IndexedDB:", error);
  }

  refreshAll();
  await renderSettings();
  await r9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();
  await checkDueRemindersWhileOpen();
});