import {
  CATEGORIES,
  PRIORITIES,
  STATUSES,
  MAX_TITLE_LENGTH,
  MAX_TEXT_LENGTH,
} from "../core/constants.js";

const VALID_CATEGORIES = new Set(CATEGORIES.map((item) => item.value));
const VALID_PRIORITIES = new Set(PRIORITIES.map((item) => item.value));
const VALID_STATUSES = new Set(STATUSES.map((item) => item.value));

export function validateQuickCaptureInput(raw = {}) {
  const errors = {};
  const title = typeof raw.title === "string" ? raw.title.trim() : "";

  if (!title) {
    errors.title = "Judul tugas wajib diisi.";
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `Judul maksimal ${MAX_TITLE_LENGTH} karakter.`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: { title },
  };
}

export function validateTaskInput(raw = {}) {
  const errors = {};

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (!title) {
    errors.title = "Judul tugas wajib diisi.";
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `Judul maksimal ${MAX_TITLE_LENGTH} karakter.`;
  }

  const description = typeof raw.description === "string" ? raw.description.trim() : "";
  if (description.length > MAX_TEXT_LENGTH) {
    errors.description = `Deskripsi maksimal ${MAX_TEXT_LENGTH} karakter.`;
  }

  const notes = typeof raw.notes === "string" ? raw.notes.trim() : "";
  if (notes.length > MAX_TEXT_LENGTH) {
    errors.notes = `Catatan maksimal ${MAX_TEXT_LENGTH} karakter.`;
  }

  const category = VALID_CATEGORIES.has(raw.category) ? raw.category : "Uncategorized";
  const priority = VALID_PRIORITIES.has(raw.priority) ? raw.priority : "Medium";
  const status = VALID_STATUSES.has(raw.status) ? raw.status : "Inbox";

  let deadlineIso = null;
  if (raw.deadline !== undefined && raw.deadline !== null && String(raw.deadline).trim() !== "") {
    const parsed = new Date(raw.deadline);
    if (Number.isNaN(parsed.getTime())) {
      errors.deadline = "Format tanggal dan jam deadline tidak valid.";
    } else {
      deadlineIso = parsed.toISOString();
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      title,
      description,
      source: typeof raw.source === "string" ? raw.source.trim() : "",
      category,
      subject: typeof raw.subject === "string" ? raw.subject.trim() : "",
      deadline: deadlineIso,
      priority,
      status,
      notes,
      resources: Array.isArray(raw.resources) ? raw.resources : [],
      subtasks: Array.isArray(raw.subtasks) ? raw.subtasks : [],
    },
  };
}