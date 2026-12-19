import { ASSIGNABLE_CATEGORIES, STATUSES } from "../core/constants.js";
import { escapeHtml, formatDisplayDateTime } from "../utils/helpers.js";

export function renderTaskCard(task, options = {}) {
  const { showCategoryMove = false, isSelected = false } = options;

  const categoryOptionsHtml = ASSIGNABLE_CATEGORIES.map((cat) => {
    const selectedAttr = task.category === cat ? "selected" : "";
    return `<option value="${escapeHtml(cat)}" ${selectedAttr}>${escapeHtml(cat)}</option>`;
  }).join("");

  const statusOptionsHtml = STATUSES.map((st) => {
    const selectedAttr = task.status === st.value ? "selected" : "";
    return `<option value="${escapeHtml(st.value)}" ${selectedAttr}>${escapeHtml(st.label)}</option>`;
  }).join("");

  const metaParts = [];
  if (task.category) metaParts.push(`<span class="tag tag--category">${escapeHtml(task.category)}</span>`);
  if (task.priority) {
    metaParts.push(
      `<span class="tag tag--priority tag--priority-${escapeHtml(task.priority.toLowerCase())}">${escapeHtml(task.priority)}</span>`
    );
  }
  if (task.status) {
    metaParts.push(
      `<span class="tag tag--status tag--status-${escapeHtml(task.status.toLowerCase().replaceAll(" ", "-"))}">${escapeHtml(task.status)}</span>`
    );
  }

  return `
    <article class="task-card glass-subcard ${isSelected ? "is-selected" : ""}" data-task-id="${escapeHtml(task.id)}">
      <div class="task-card__top">
        <div class="task-card__tags">${metaParts.join("")}</div>
        <span class="task-card__id">${escapeHtml(task.id)}</span>
      </div>

      <button type="button" class="task-card__title-btn" data-action="inspect" data-task-id="${escapeHtml(task.id)}">
        ${escapeHtml(task.title)}
      </button>

      ${
        task.source || task.subject || task.deadline
          ? `<div class="task-card__context">
              ${task.source ? `<span>Dari: ${escapeHtml(task.source)}</span>` : ""}
              ${task.subject ? `<span>Mapel/Topik: ${escapeHtml(task.subject)}</span>` : ""}
              <span>Deadline: ${escapeHtml(formatDisplayDateTime(task.deadline))}</span>
            </div>`
          : `<div class="task-card__context">
              <span>Deadline: ${escapeHtml(formatDisplayDateTime(task.deadline))}</span>
            </div>`
      }

      <div class="task-card__actions">
        ${
          showCategoryMove
            ? `<label class="inline-control">
                <span class="inline-control__label">Pindah Kategori</span>
                <select class="select-sm" data-action="move-category" data-task-id="${escapeHtml(task.id)}">
                  <option value="" ${task.category === "Uncategorized" ? "selected" : ""}>Pilih kategori...</option>
                  ${categoryOptionsHtml}
                </select>
              </label>`
            : `<label class="inline-control">
                <span class="inline-control__label">Status</span>
                <select class="select-sm" data-action="change-status" data-task-id="${escapeHtml(task.id)}">
                  ${statusOptionsHtml}
                </select>
              </label>`
        }

        <div class="task-card__btn-group">
          <button type="button" class="btn btn--secondary btn--xs" data-action="edit" data-task-id="${escapeHtml(task.id)}">
            Edit
          </button>
          <button type="button" class="btn btn--danger btn--xs" data-action="delete" data-task-id="${escapeHtml(task.id)}">
            Hapus
          </button>
        </div>
      </div>
    </article>
  `;
}