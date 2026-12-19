import { getState } from "../../core/store.js";
import { quickCaptureTask, updateTask, deleteTask } from "../../services/task-service.js";
import { renderTaskCard } from "../../components/task-card.js";
import { escapeHtml } from "../../utils/helpers.js";

export function initInboxView({ onEditTask, onInspectTask } = {}) {
  const container = document.getElementById("view-inbox");
  if (!container) return () => {};

  function render() {
    const { tasks, selectedTaskId } = getState();
    const inboxTasks = tasks.filter(
      (task) => task.status === "Inbox" || task.category === "Uncategorized"
    );

    container.innerHTML = `
      <div class="panel glass-card">
        <div class="panel__header">
          <div>
            <h2 class="panel__title">Assignment Inbox</h2>
            <p class="panel__subtitle">Tangkap tugas cepat tanpa harus mengisi semua detail, lalu pindahkan ke kategori</p>
          </div>
          <span class="badge badge--mint">${inboxTasks.length} item</span>
        </div>

        <form class="quick-capture-form" data-inbox-capture-form novalidate>
          <div class="form-field form-field--grow">
            <label class="form-label" for="inbox-quick-title">Quick Capture</label>
            <input
              id="inbox-quick-title"
              name="title"
              type="text"
              class="input-glass"
              placeholder="Contoh: Kerjakan latihan soal Matematika bab 4..."
              autocomplete="off"
            />
            <p class="form-error" data-inbox-error hidden></p>
          </div>
          <button type="submit" class="btn btn--primary btn--sm">Simpan ke Inbox</button>
        </form>

        <div class="task-list" data-inbox-list>
          ${
            inboxTasks.length > 0
              ? inboxTasks.map((t) => renderTaskCard(t, { showCategoryMove: true, isSelected: t.id === selectedTaskId })).join("")
              : `<div class="empty-state">
                  <p class="empty-state__title">Inbox kosong</p>
                  <p class="empty-state__desc">Gunakan Quick Capture di atas untuk mencatat tugas baru dengan cepat.</p>
                </div>`
          }
        </div>
      </div>
    `;

    const form = container.querySelector("[data-inbox-capture-form]");
    const input = form?.querySelector('input[name="title"]');
    const errorEl = form?.querySelector("[data-inbox-error]");

    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = quickCaptureTask(input?.value ?? "");
      if (!result.ok) {
        if (errorEl) {
          errorEl.textContent = result.errors.title || "Input tidak valid.";
          errorEl.hidden = false;
        }
        input?.focus();
        return;
      }

      if (errorEl) {
        errorEl.textContent = "";
        errorEl.hidden = true;
      }
      if (input) input.value = "";
    });

    container.querySelectorAll('[data-action="move-category"]').forEach((select) => {
      select.addEventListener("change", (e) => {
        const taskId = e.currentTarget.dataset.taskId;
        const chosenCategory = e.currentTarget.value;
        if (!taskId || !chosenCategory) return;
        updateTask(taskId, {
          category: chosenCategory,
          status: "To Do",
        });
      });
    });

    container.querySelectorAll('[data-action="inspect"]').forEach((btn) => {
      btn.addEventListener("click", () => onInspectTask?.(btn.dataset.taskId));
    });

    container.querySelectorAll('[data-action="edit"]').forEach((btn) => {
      btn.addEventListener("click", () => onEditTask?.(btn.dataset.taskId));
    });

    container.querySelectorAll('[data-action="delete"]').forEach((btn) => {
      btn.addEventListener("click", () => deleteTask(btn.dataset.taskId));
    });
  }

  render();
  return render;
}