import { eventBus } from "./event-bus.js";

function getTodayDateKey(date = new Date(), timeZone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone,
  }).format(date);
}

const state = {
  tasks: [],
  reminders: [],
  activeView: "dashboard",
  selectedTaskId: null,
  editingTaskId: null,
  selectedDateKey: getTodayDateKey(),
};

export function getState() {
  return {
    ...state,
    tasks: [...state.tasks],
    reminders: [...state.reminders],
  };
}

export function setTasks(nextTasks) {
  state.tasks = Array.isArray(nextTasks) ? nextTasks : [];
  eventBus.emit("tasks:changed", getState().tasks);
}

export function setReminders(nextReminders) {
  state.reminders = Array.isArray(nextReminders) ? nextReminders : [];
  eventBus.emit("reminders:changed", getState().reminders);
}

export function setActiveView(viewName) {
  state.activeView = viewName;
  eventBus.emit("view:changed", viewName);
}

export function setSelectedTaskId(taskId) {
  state.selectedTaskId = taskId ?? null;
  eventBus.emit("task:selected", state.selectedTaskId);
}

export function setEditingTaskId(taskId) {
  state.editingTaskId = taskId ?? null;
  eventBus.emit("task:editing", state.editingTaskId);
}

export function setSelectedDateKey(dateKey) {
  if (typeof dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    state.selectedDateKey = dateKey;
    eventBus.emit("calendar:date-selected", state.selectedDateKey);
  }
}