import { DB_VERSION, DEFAULT_SETTINGS } from "./database.js";
import { taskRepository, settingsRepository } from "./task-repository.js";
import { validateTaskInput } from "../utils/validation.js";
import { generateId } from "../utils/helpers.js";

export const BACKUP_FORMAT = "taskora-backup";
export const BACKUP_SCHEMA_VERSION = 1;

export async function createBackupPayload() {
  const [tasks, settings] = await Promise.all([
    taskRepository.getAll(),
    settingsRepository.get(),
  ]);

  return {
    format: BACKUP_FORMAT,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    dbVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      tasks,
      settings,
    },
  };
}

export function downloadBackupFile(payload) {
  const jsonText = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonText], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const stamp = new Date().toISOString().slice(0, 10);
  const link = document.createElement("a");
  link.href = url;
  link.download = `taskora-backup-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackup(rawText) {
  if (typeof rawText !== "string" || !rawText.trim()) {
    return { ok: false, error: "Berkas backup kosong atau tidak dapat dibaca." };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: "Format JSON tidak valid." };
  }

  if (!parsed || typeof parsed !== "object") {
    return { ok: false, error: "Struktur berkas backup tidak dikenali." };
  }

  if (parsed.format !== BACKUP_FORMAT) {
    return { ok: false, error: "Berkas ini bukan backup resmi TASKORA." };
  }

  const rawTasks = parsed.data?.tasks;
  if (!Array.isArray(rawTasks)) {
    return { ok: false, error: "Data tasks pada berkas backup tidak valid." };
  }

  const seenIds = new Set();
  const normalizedTasks = [];

  for (let i = 0; i < rawTasks.length; i += 1) {
    const item = rawTasks[i];
    if (!item || typeof item !== "object") {
      return { ok: false, error: `Item tugas ke-${i + 1} tidak valid.` };
    }

    const check = validateTaskInput(item);
    if (!check.isValid) {
      const firstErr = Object.values(check.errors)[0] || "Data tugas tidak valid.";
      return { ok: false, error: `Tugas ke-${i + 1} gagal divalidasi: ${firstErr}` };
    }

    const candidateId =
      typeof item.id === "string" && item.id.trim() ? item.id.trim() : generateId("tsk");
    const uniqueId = seenIds.has(candidateId) ? generateId("tsk") : candidateId;
    seenIds.add(uniqueId);

    const nowIso = new Date().toISOString();
    normalizedTasks.push({
      id: uniqueId,
      ...check.sanitized,
      assignedAt: typeof item.assignedAt === "string" ? item.assignedAt : nowIso,
      createdAt: typeof item.createdAt === "string" ? item.createdAt : nowIso,
      updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : nowIso,
    });
  }

  const rawSettings = parsed.data?.settings;
  const normalizedSettings = {
    ...DEFAULT_SETTINGS,
    ...(rawSettings && typeof rawSettings === "object" ? rawSettings : {}),
    id: DEFAULT_SETTINGS.id,
    preferences: {
      ...DEFAULT_SETTINGS.preferences,
      ...(rawSettings?.preferences && typeof rawSettings.preferences === "object"
        ? rawSettings.preferences
        : {}),
    },
    updatedAt: new Date().toISOString(),
  };

  return {
    ok: true,
    payload: {
      tasks: normalizedTasks,
      settings: normalizedSettings,
    },
  };
}

export async function restoreFromBackupText(rawText) {
  const checked = parseAndValidateBackup(rawText);
  if (!checked.ok) {
    return checked;
  }

  const { tasks, settings } = checked.payload;
  await taskRepository.replaceAll(tasks);
  await settingsRepository.save(settings);

  return {
    ok: true,
    restoredCount: tasks.length,
    tasks,
    settings,
  };
}