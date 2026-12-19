import { getState } from "../../core/store.js";
import {
  getTaskById,
  deleteTask,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  isTaskOverdue,
} from "../../services/task-service.js";
import {
  createReminderForTask,
  cancelReminder,
  deleteReminder,
  getBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8,
  requestBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8,
} from "../../services/reminder-service.js";
import {
  escapeHtml,
  formatDisplayDateTime,
  parseDatetimeLocalToIso,
} from "../../utils/helpers.js";

export function initTaskDetailView({ onEditTask } = {}) {
  const container = document.getElementById("task-detail-panel");
  if (!container) return () => {};

  let reminderError = "";

  function render() {
    const { selectedTaskId, reminders } = getState();
    const task = selectedTaskId ? getTaskById(selectedTaskId) : null;

    if (!task) {
      container.innerHTML = `
        <div class="panel__header">
          <div>
            <h2 class="panel__title">Task Detail</h2>
            <p class="panel__subtitle">Pilih salah satu tugas untuk melihat konteks, subtasks &amp; pengingat</p>
          </div>
        </div>
        <div class="empty-state">
          <p class="empty-state__title">Belum ada tugas dipilih</p>
          <p class="empty-state__desc">Klik judul tugas di Inbox, All Tasks, Calendar, atau Task Board.</p>
        </div>
      `;
      return;
    }

    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const completedSubs = subtasks.filter((s) => s.completed).length;
    const overdue = isTaskOverdue(task);
    const taskReminders = reminders.filter((r) => r.taskId === task.id);
    const permission = getBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();

    const subtasksHtml = subtasks
      .map(
        (sub) => `
          <li class="subtask-item ${sub.completed ? "is-done" : ""}">
            <label class="subtask-item__label">
              <input
                type="checkbox"
                data-subtask-toggle="${escapeHtml(sub.id)}"
                ${sub.completed ? "checked" : ""}
              />
              <span>${escapeHtml(sub.title)}</span>
            </label>
            <button
              type="button"
              class="icon-btn icon-btn--ghost"
              data-subtask-delete="${escapeHtml(sub.id)}"
              aria-label="Hapus subtask ${escapeHtml(sub.title)}"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </li>
        `
      )
      .join("");

    const remindersHtml = taskReminders
      .map(
        (rem) => `
          <li class="subtask-item">
            <div style="min-width:0;">
              <strong style="display:block;font-size:0.8125rem;">${escapeHtml(formatDisplayDateTime(rem.scheduledAt))}</strong>
              <span class="detail-label">Status: ${escapeHtml(rem.deliveryStatus)}</span>
            </div>
            <div class="task-card__btn-group">
              ${
                rem.deliveryStatus === "Pending"
                  ? `<button type="button" class="btn btn--secondary btn--xs" data-rem-cancel="${escapeHtml(rem.id)}">Batal</button>`
                  : ""
              }
              <button type="button" class="btn btn--danger btn--xs" data-rem-delete="${escapeHtml(rem.id)}">Hapus</button>
            </div>
          </li>
        `
      )
      .join("");

    container.innerHTML = `
      <div class="panel__header">
        <div>
          <h2 class="panel__title">Task Detail</h2>
          <p class="panel__subtitle">
            ID: ${escapeHtml(task.id)}
            ${overdue ? ' • <span class="form-error">Overdue</span>' : ""}
          </p>
        </div>
        <div class="task-card__btn-group">
          <button type="button" class="btn btn--secondary btn--xs" data-detail-edit="${escapeHtml(task.id)}">Edit</button>
          <button type="button" class="btn btn--danger btn--xs" data-detail-delete="${escapeHtml(task.id)}">Hapus</button>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-item detail-item--full">
          <span class="detail-label">Judul Tugas</span>
          <strong class="detail-value">${escapeHtml(task.title)}</strong>
        </div>

        <div class="detail-item detail-item--full">
          <span class="detail-label">Deskripsi / Instruksi</span>
          <p class="detail-value">${task.description ? escapeHtml(task.description) : "—"}</p>
        </div>

        <div class="detail-item">
          <span class="detail-label">Kategori</span>
          <span class="detail-value">${escapeHtml(task.category)}</span>
        </div>

        <div class="detail-item">
          <span class="detail-label">Prioritas</span>
          <span class="detail-value">${escapeHtml(task.priority)}</span>
        </div>

        <div class="detail-item">
          <span class="detail-label">Status</span>
          <span class="detail-value">${escapeHtml(task.status)}</span>
        </div>

        <div class="detail-item">
          <span class="detail-label">Pemberi Tugas</span>
          <span class="detail-value">${task.source ? escapeHtml(task.source) : "—"}</span>
        </div>

        <div class="detail-item">
          <span class="detail-label">Mapel / Topik</span>
          <span class="detail-value">${task.subject ? escapeHtml(task.subject) : "—"}</span>
        </div>

        <div class="detail-item">
          <span class="detail-label">Deadline</span>
          <span class="detail-value">${escapeHtml(formatDisplayDateTime(task.deadline))}</span>
        </div>

        <div class="detail-item detail-item--full">
          <span class="detail-label">Catatan</span>
          <p class="detail-value">${task.notes ? escapeHtml(task.notes) : "—"}</p>
        </div>
      </div>

      <div class="subtasks-box">
        <div class="subtasks-box__header">
          <strong class="detail-label">Subtasks (${completedSubs}/${subtasks.length})</strong>
        </div>

        <form class="subtask-add-form" data-subtask-form>
          <input
            type="text"
            name="subtaskTitle"
            class="input-glass"
            placeholder="Tambah langkah/subtask..."
            aria-label="Judul subtask baru"
          />
          <button type="submit" class="btn btn--secondary btn--sm">Tambah</button>
        </form>

        ${
          subtasks.length > 0
            ? `<ul class="subtask-list">${subtasksHtml}</ul>`
            : `<p class="panel__note">Belum ada subtask pada tugas ini.</p>`
        }
      </div>

      <div class="subtasks-box">
        <div class="panel__header" style="padding:0;">
          <strong class="detail-label">Reminders (${taskReminders.length})</strong>
          ${
            permission === "default"
              ? `<button type="button" class="btn btn--secondary btn--xs" data-request-notif>Aktifkan Notifikasi</button>`
              : `<span class="badge badge--outline">Izin: ${escapeHtml(permission)}</span>`
          }
        </div>

        <form class="subtask-add-form" data-reminder-form>
          <input
            type="datetime-local"
            name="scheduledAt"
            class="input-glass"
            aria-label="Tanggal dan jam pengingat"
          />
          <button type="submit" class="btn btn--primary btn--sm">Atur</button>
        </form>

        ${
          reminderError
            ? `<p class="form-error">${escapeHtml(reminderError)}</p>`
            : ""
        }

        ${
          taskReminders.length > 0
            ? `<ul class="subtask-list">${remindersHtml}</ul>`
            : `<p class="panel__note">Belum ada pengingat. Kamu bebas memilih tanggal &amp; jam sebelum deadline.</p>`
        }
      </div>
    `;

    container.querySelector("[data-detail-edit]")?.addEventListener("click", (e) => {
      onEditTask?.(e.currentTarget.dataset.detailEdit);
    });

    container.querySelector("[data-detail-delete]")?.addEventListener("click", (e) => {
      deleteTask(e.currentTarget.dataset.detailDelete);
    });

    const subForm = container.querySelector("[data-subtask-form]");
    subForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = subForm.elements.subtaskTitle;
      const res = await addSubtask(task.id, input?.value ?? "");
      if (res.ok && input) input.value = "";
    });

    container.querySelectorAll("[data-subtask-toggle]").forEach((cb) => {
      cb.addEventListener("change", () => toggleSubtask(task.id, cb.dataset.subtaskToggle));
    });

    container.querySelectorAll("[data-subtask-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteSubtask(task.id, btn.dataset.subtaskDelete));
    });

    container.querySelector("[data-request-notif]")?.addEventListener("click", async () => {
      await requestBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8();
      render();
    });

    const remForm = container.querySelector("[data-reminder-form]");
    remForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const iso = parseDatetimeLocalToIso(remForm.elements.scheduledAt.value);
      const res = await createReminderForTask(task, iso);
      if (!res.ok) {
        reminderError = res.error;
        render();
        return;
      }
      reminderError = "";
      remForm.reset();
    });

    container.querySelectorAll("[data-rem-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => cancelReminder(btn.dataset.remCancel));
    });

    container.querySelectorAll("[data-rem-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteReminder(btn.dataset.remDelete));
    });
  }

  render();
  return render;
}