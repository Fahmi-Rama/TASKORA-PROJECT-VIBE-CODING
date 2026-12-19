import {
  DEFAULT_CATEGORY,
  DEFAULT_PRIORITY,
  DEFAULT_STATUS,
} from "../core/constants.js";
import { getState, setTasks, setSelectedTaskId } from "../core/store.js";
import { taskRepository } from "../database/task-repository.js";
import { recordMutationForSync } from "./sync-service.js";
import { syncRemindersOnTaskChange, removeRemindersForTask } from "./reminder-service.js";
import { generateId, isSameDayInTimezone } from "../utils/helpers.js";
import { validateQuickCaptureInput, validateTaskInput } from "../utils/validation.js";

const PRIORITY_WEIGHT = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

function normalizeSubtasks(rawSubtasks) {
  if (!Array.isArray(rawSubtasks)) return [];
  return rawSubtasks
    .filter((item) => item && typeof item.title === "string" && item.title.trim())
    .map((item) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId("sub"),
      title: item.title.trim(),
      completed: Boolean(item.completed),
    }));
}

function buildTaskEntity(input, existing = null) {
  const nowIso = new Date().toISOString();
  const nextStatus = input.status ?? DEFAULT_STATUS;
  const completedAt =
    nextStatus === "Completed"
      ? existing?.completedAt || nowIso
      : null;

  return {
    id: existing ? existing.id : generateId("tsk"),
    title: input.title,
    description: input.description ?? "",
    source: input.source ?? "",
    category: input.category ?? DEFAULT_CATEGORY,
    subject: input.subject ?? "",
    assignedAt: existing ? existing.assignedAt : nowIso,
    deadline: input.deadline ?? null,
    priority: input.priority ?? DEFAULT_PRIORITY,
    status: nextStatus,
    completedAt,
    notes: input.notes ?? "",
    resources: input.resources ?? [],
    subtasks: normalizeSubtasks(input.subtasks),
    createdAt: existing ? existing.createdAt : nowIso,
    updatedAt: nowIso,
  };
}

export async function loadTasksFromDatabase() {
  const storedTasks = await taskRepository.getAll();
  setTasks(storedTasks);

  const { selectedTaskId } = getState();
  if (!selectedTaskId && storedTasks.length > 0) {
    setSelectedTaskId(storedTasks[0].id);
  } else if (selectedTaskId && !storedTasks.some((t) => t.id === selectedTaskId)) {
    setSelectedTaskId(storedTasks[0]?.id ?? null);
  }

  return storedTasks;
}

export async function quickCaptureTask(rawTitle) {
  const check = validateQuickCaptureInput({ title: rawTitle });
  if (!check.isValid) {
    return { ok: false, errors: check.errors };
  }

  const newTask = buildTaskEntity({
    title: check.sanitized.title,
    category: DEFAULT_CATEGORY,
    priority: DEFAULT_PRIORITY,
    status: "Inbox",
  });

  await taskRepository.save(newTask);
  await recordMutationForSync({
    operation: "create",
    entityType: "task",
    entityId: newTask.id,
    payload: newTask,
  });

  const { tasks } = getState();
  setTasks([newTask, ...tasks]);
  setSelectedTaskId(newTask.id);

  return { ok: true, task: newTask };
}

export async function createTask(rawInput) {
  const check = validateTaskInput(rawInput);
  if (!check.isValid) {
    return { ok: false, errors: check.errors };
  }

  const newTask = buildTaskEntity(check.sanitized);
  await taskRepository.save(newTask);
  await recordMutationForSync({
    operation: "create",
    entityType: "task",
    entityId: newTask.id,
    payload: newTask,
  });

  const { tasks } = getState();
  setTasks([newTask, ...tasks]);
  setSelectedTaskId(newTask.id);

  return { ok: true, task: newTask };
}

export async function updateTask(taskId, patchInput) {
  const { tasks, selectedTaskId } = getState();
  const index = tasks.findIndex((item) => item.id === taskId);
  if (index === -1) {
    return { ok: false, errors: { general: "Tugas tidak ditemukan." } };
  }

  const currentTask = tasks[index];
  const merged = {
    ...currentTask,
    ...patchInput,
  };

  const check = validateTaskInput(merged);
  if (!check.isValid) {
    return { ok: false, errors: check.errors };
  }

  const updatedTask = buildTaskEntity(check.sanitized, currentTask);
  await taskRepository.save(updatedTask);
  await recordMutationForSync({
    operation: "update",
    entityType: "task",
    entityId: updatedTask.id,
    payload: updatedTask,
  });

  await syncRemindersOnTaskChange(updatedTask);

  const nextTasks = [...tasks];
  nextTasks[index] = updatedTask;
  setTasks(nextTasks);

  if (selectedTaskId === taskId) {
    setSelectedTaskId(updatedTask.id);
  }

  return { ok: true, task: updatedTask };
}

export async function deleteTask(taskId) {
  const { tasks, selectedTaskId } = getState();
  const filtered = tasks.filter((item) => item.id !== taskId);
  if (filtered.length === tasks.length) {
    return { ok: false, error: "Tugas tidak ditemukan." };
  }

  await taskRepository.remove(taskId);
  await removeRemindersForTask(taskId);
  await recordMutationForSync({
    operation: "delete",
    entityType: "task",
    entityId: taskId,
  });

  setTasks(filtered);

  if (selectedTaskId === taskId) {
    setSelectedTaskId(filtered[0]?.id ?? null);
  }

  return { ok: true };
}

export async function addSubtask(taskId, title) {
  const trimmed = typeof title === "string" ? title.trim() : "";
  if (!trimmed) {
    return { ok: false, error: "Judul subtask wajib diisi." };
  }

  const task = getTaskById(taskId);
  if (!task) {
    return { ok: false, error: "Tugas tidak ditemukan." };
  }

  const nextSubtasks = [
    ...(Array.isArray(task.subtasks) ? task.subtasks : []),
    { id: generateId("sub"), title: trimmed, completed: false },
  ];

  return updateTask(taskId, { subtasks: nextSubtasks });
}

export async function toggleSubtask(taskId, subtaskId) {
  const task = getTaskById(taskId);
  if (!task) {
    return { ok: false, error: "Tugas tidak ditemukan." };
  }

  const nextSubtasks = (Array.isArray(task.subtasks) ? task.subtasks : []).map((sub) =>
    sub.id === subtaskId ? { ...sub, completed: !sub.completed } : sub
  );

  return updateTask(taskId, { subtasks: nextSubtasks });
}

export async function deleteSubtask(taskId, subtaskId) {
  const task = getTaskById(taskId);
  if (!task) {
    return { ok: false, error: "Tugas tidak ditemukan." };
  }

  const nextSubtasks = (Array.isArray(task.subtasks) ? task.subtasks : []).filter(
    (sub) => sub.id !== subtaskId
  );

  return updateTask(taskId, { subtasks: nextSubtasks });
}

export function getTaskById(taskId) {
  const { tasks } = getState();
  return tasks.find((item) => item.id === taskId) ?? null;
}

export function isTaskOverdue(task, now = new Date()) {
  if (!task || !task.deadline) return false;
  if (task.status === "Completed") return false;
  const dueTime = new Date(task.deadline).getTime();
  if (Number.isNaN(dueTime)) return false;
  return dueTime < now.getTime();
}

export function getDeadlineRadarTasks(tasks = getState().tasks, windowHours = 72, now = new Date()) {
  const limitMs = now.getTime() + windowHours * 3600 * 1000;
  return tasks
    .filter((t) => {
      if (!t.deadline || t.status === "Completed") return false;
      const dueTime = new Date(t.deadline).getTime();
      if (Number.isNaN(dueTime)) return false;
      return dueTime >= now.getTime() && dueTime <= limitMs;
    })
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
}

export function getOverdueTasks(tasks = getState().tasks, now = new Date()) {
  return tasks
    .filter((t) => isTaskOverdue(t, now))
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
}

export function getCompletedHistoryTasks(tasks = getState().tasks) {
  return tasks
    .filter((t) => t.status === "Completed")
    .sort(
      (a, b) =>
        new Date(b.completedAt || b.updatedAt || 0) - new Date(a.completedAt || a.updatedAt || 0)
    );
}

export function sortTasks(tasks, sortBy = "newest") {
  const copy = [...tasks];
  switch (sortBy) {
    case "deadline-asc":
      return copy.sort((a, b) => {
        if (!a.deadline && !b.deadline) return 0;
        if (!a.deadline) return 1;
        if (!b.deadline) return -1;
        return new Date(a.deadline) - new Date(b.deadline);
      });
    case "priority-desc":
      return copy.sort(
        (a, b) => (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0)
      );
    case "title-asc":
      return copy.sort((a, b) => a.title.localeCompare(b.title, "id"));
    case "newest":
    default:
      return copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }
}

export function computeTaskStats(tasks = getState().tasks) {
  const total = tasks.length;
  const inProgress = tasks.filter((t) => t.status === "In Progress").length;
  const completed = tasks.filter((t) => t.status === "Completed").length;
  const dueToday = tasks.filter(
    (t) => t.status !== "Completed" && isSameDayInTimezone(t.deadline)
  ).length;
  const overdue = getOverdueTasks(tasks).length;
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    total,
    inProgress,
    dueToday,
    completed,
    overdue,
    completionRate,
  };
}