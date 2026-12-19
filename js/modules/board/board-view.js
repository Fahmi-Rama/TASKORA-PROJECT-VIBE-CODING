import { STATUSES } from "../../core/constants.js";
import { getState } from "../../core/store.js";
import { updateTask } from "../../services/task-service.js";
import { escapeHtml, formatDisplayDateTime } from "../../utils/helpers.js";

export function initBoardView({ onInspectTask, onEditTask } = {}) {
  const container = document.getElementById("view-board");
  if (!container) return () => {};

  let draggedTaskId = null;

  function render() {
    const { tasks } = getState();

    const columnsHtml = STATUSES.map((col) => {
      const colTasks = tasks.filter((t) => t.status === col.value);

      const cardsHtml =
        colTasks.length > 0
          ? colTasks
              .map(
                (t) => `
                  <article
                    class="board-card glass-subcard"
                    draggable="true"
                    data-board-task-id="${escapeHtml(t.id)}"
                  >
                    <div class="task-card__top">
                      <span class="tag tag--category">${escapeHtml(t.category)}</span>
                      <span class="tag">${escapeHtml(t.priority)}</span>
                    </div>

                    <button
                      type="button"
                      class="task-card__title-btn"
                      data-board-inspect="${escapeHtml(t.id)}"
                    >
                      ${escapeHtml(t.title)}
                    </button>

                    <span class="task-card__id">
                      Deadline: ${escapeHtml(formatDisplayDateTime(t.deadline))}
                    </span>

                    <div class="board-card__footer">
                      <label class="inline-control">
                        <span class="inline-control__label">Pindah</span>
                        <select class="select-sm" data-board-status-select="${escapeHtml(t.id)}">
                          ${STATUSES.map(
                            (st) =>
                              `<option value="${escapeHtml(st.value)}" ${
                                t.status === st.value ? "selected" : ""
                              }>${escapeHtml(st.label)}</option>`
                          ).join("")}
                        </select>
                      </label>

                      <button
                        type="button"
                        class="btn btn--secondary btn--xs"
                        data-board-edit="${escapeHtml(t.id)}"
                      >
                        Edit
                      </button>
                    </div>
                  </article>
                `
              )
              .join("")
          : `<div class="board-empty">Belum ada tugas di ${escapeHtml(col.label)}</div>`;

      return `
        <section class="board-column glass-subcard" data-board-column="${escapeHtml(col.value)}" aria-label="Kolom ${escapeHtml(col.label)}">
          <div class="board-column__header">
            <h3 class="board-column__title">${escapeHtml(col.label)}</h3>
            <span class="badge badge--outline">${colTasks.length}</span>
          </div>
          <div class="board-column__body" data-drop-zone="${escapeHtml(col.value)}">
            ${cardsHtml}
          </div>
        </section>
      `;
    }).join("");

    container.innerHTML = `
      <div class="panel glass-card">
        <div class="panel__header">
          <div>
            <h2 class="panel__title">Task Board (Kanban)</h2>
            <p class="panel__subtitle">Drag &amp; drop kartu antar kolom atau ubah status langsung (Submitted ≠ Completed)</p>
          </div>
          <span class="badge badge--mint">Phase 04</span>
        </div>

        <div class="board-grid">
          ${columnsHtml}
        </div>
      </div>
    `;

    // Drag & Drop handlers
    container.querySelectorAll("[data-board-task-id]").forEach((card) => {
      card.addEventListener("dragstart", (e) => {
        draggedTaskId = card.dataset.boardTaskId;
        card.classList.add("is-dragging");
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", draggedTaskId || "");
        }
      });

      card.addEventListener("dragend", () => {
        draggedTaskId = null;
        card.classList.remove("is-dragging");
        container.querySelectorAll("[data-drop-zone]").forEach((zone) => {
          zone.classList.remove("is-drag-over");
        });
      });
    });

    container.querySelectorAll("[data-drop-zone]").forEach((zone) => {
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("is-drag-over");
      });

      zone.addEventListener("dragleave", () => {
        zone.classList.remove("is-drag-over");
      });

      zone.addEventListener("drop", async (e) => {
        e.preventDefault();
        zone.classList.remove("is-drag-over");
        const targetStatus = zone.dataset.dropZone;
        const taskId =
          draggedTaskId || e.dataTransfer?.getData("text/plain") || "";
        if (!taskId || !targetStatus) return;

        const currentTask = getState().tasks.find((item) => item.id === taskId);
        if (currentTask && currentTask.status !== targetStatus) {
          await updateTask(taskId, { status: targetStatus });
        }
      });
    });

    container.querySelectorAll("[data-board-status-select]").forEach((sel) => {
      sel.addEventListener("change", async (e) => {
        await updateTask(e.currentTarget.dataset.boardStatusSelect, {
          status: e.currentTarget.value,
        });
      });
    });

    container.querySelectorAll("[data-board-inspect]").forEach((btn) => {
      btn.addEventListener("click", () => onInspectTask?.(btn.dataset.boardInspect));
    });

    container.querySelectorAll("[data-board-edit]").forEach((btn) => {
      btn.addEventListener("click", () => onEditTask?.(btn.dataset.boardEdit));
    });
  }

  render();
  return render;
}