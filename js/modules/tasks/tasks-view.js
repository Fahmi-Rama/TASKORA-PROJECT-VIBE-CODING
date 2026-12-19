import { CATEGORIES, PRIORITIES, STATUSES } from "../../core/constants.js";
import { getState } from "../../core/store.js";
import { updateTask, deleteTask, sortTasks, isTaskOverdue } from "../../services/task-service.js";
import { renderTaskCard } from "../../components/task-card.js";
import { escapeHtml } from "../../utils/helpers.js";

export function initTasksView({ onOpenCreate, onEditTask, onInspectTask } = {}) {
  const container = document.getElementById("view-tasks");
  if (!container) return () => {};

  const filters = {
    query: "",
    category: "ALL",
    priority: "ALL",
    status: "ALL",
    sortBy: "newest",
  };

  function getFilteredAndSortedTasks(tasks) {
    const filtered = tasks.filter((task) => {
      if (filters.category !== "ALL" && task.category !== filters.category) return false;
      if (filters.priority !== "ALL" && task.priority !== filters.priority) return false;
      if (filters.status !== "ALL" && task.status !== filters.status) return false;
      if (filters.query) {
        const q = filters.query.toLowerCase();
        const subText = Array.isArray(task.subtasks)
          ? task.subtasks.map((s) => s.title).join(" ")
          : "";
        const hay = `${task.title} ${task.subject} ${task.source} ${task.description} ${subText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return sortTasks(filtered, filters.sortBy);
  }

  function render() {
    const { tasks, selectedTaskId } = getState();
    const visibleTasks = getFilteredAndSortedTasks(tasks);

    const categoryOpts = CATEGORIES.map(
      (c) => `<option value="${escapeHtml(c.value)}" ${filters.category === c.value ? "selected" : ""}>${escapeHtml(c.label)}</option>`
    ).join("");

    const priorityOpts = PRIORITIES.map(
      (p) => `<option value="${escapeHtml(p.value)}" ${filters.priority === p.value ? "selected" : ""}>${escapeHtml(p.label)}</option>`
    ).join("");

    const statusOpts = STATUSES.map(
      (s) => `<option value="${escapeHtml(s.value)}" ${filters.status === s.value ? "selected" : ""}>${escapeHtml(s.label)}</option>`
    ).join("");

    container.innerHTML = `
      <div class="panel glass-card">
        <div class="panel__header">
          <div>
            <h2 class="panel__title">All Tasks</h2>
            <p class="panel__subtitle">Kelola seluruh tugas dengan pencarian, filter, sorting, dan subtasks</p>
          </div>
          <button type="button" class="btn btn--primary btn--sm" data-new-task-btn>
            + Tugas Baru
          </button>
        </div>

        <div class="filter-bar">
          <input
            type="search"
            class="input-glass"
            placeholder="Cari judul, mapel, pemberi tugas, atau subtask..."
            value="${escapeHtml(filters.query)}"
            data-filter="query"
            aria-label="Cari tugas"
          />

          <select class="select-glass" data-filter="category" aria-label="Filter kategori">
            <option value="ALL">Semua Kategori</option>
            ${categoryOpts}
          </select>

          <select class="select-glass" data-filter="priority" aria-label="Filter prioritas">
            <option value="ALL">Semua Prioritas</option>
            ${priorityOpts}
          </select>

          <select class="select-glass" data-filter="status" aria-label="Filter status">
            <option value="ALL">Semua Status</option>
            ${statusOpts}
          </select>

          <select class="select-glass" data-filter="sortBy" aria-label="Urutkan tugas">
            <option value="newest" ${filters.sortBy === "newest" ? "selected" : ""}>Terbaru dibuat</option>
            <option value="deadline-asc" ${filters.sortBy === "deadline-asc" ? "selected" : ""}>Deadline terdekat</option>
            <option value="priority-desc" ${filters.sortBy === "priority-desc" ? "selected" : ""}>Prioritas tertinggi</option>
            <option value="title-asc" ${filters.sortBy === "title-asc" ? "selected" : ""}>Judul (A–Z)</option>
          </select>
        </div>

        <div class="task-list">
          ${
            visibleTasks.length > 0
              ? visibleTasks
                  .map((t) => {
                    const cardHtml = renderTaskCard(t, {
                      showCategoryMove: false,
                      isSelected: t.id === selectedTaskId,
                    });
                    const subList = Array.isArray(t.subtasks) ? t.subtasks : [];
                    const doneCount = subList.filter((s) => s.completed).length;
                    const overdueBadge = isTaskOverdue(t)
                      ? `<span class="tag tag--overdue">Overdue</span>`
                      : "";
                    const subBadge =
                      subList.length > 0
                        ? `<span class="tag">Subtasks ${doneCount}/${subList.length}</span>`
                        : "";

                    if (!overdueBadge && !subBadge) return cardHtml;

                    return cardHtml.replace(
                      `<div class="task-card__tags">`,
                      `<div class="task-card__tags">${overdueBadge}${subBadge}`
                    );
                  })
                  .join("")
              : `<div class="empty-state">
                  <p class="empty-state__title">Tidak ada tugas yang cocok</p>
                  <p class="empty-state__desc">Buat tugas baru atau ubah filter pencarian untuk melihat daftar tugas.</p>
                </div>`
          }
        </div>
      </div>
    `;

    container.querySelector("[data-new-task-btn]")?.addEventListener("click", () => onOpenCreate?.());

    container.querySelector('[data-filter="query"]')?.addEventListener("input", (e) => {
      filters.query = e.currentTarget.value.trim();
      render();
    });

    container.querySelector('[data-filter="category"]')?.addEventListener("change", (e) => {
      filters.category = e.currentTarget.value;
      render();
    });

    container.querySelector('[data-filter="priority"]')?.addEventListener("change", (e) => {
      filters.priority = e.currentTarget.value;
      render();
    });

    container.querySelector('[data-filter="status"]')?.addEventListener("change", (e) => {
      filters.status = e.currentTarget.value;
      render();
    });

    container.querySelector('[data-filter="sortBy"]')?.addEventListener("change", (e) => {
      filters.sortBy = e.currentTarget.value;
      render();
    });

    container.querySelectorAll('[data-action="change-status"]').forEach((select) => {
      select.addEventListener("change", (e) => {
        updateTask(e.currentTarget.dataset.taskId, { status: e.currentTarget.value });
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