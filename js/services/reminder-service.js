import { DEFAULT_TIMEZONE } from "../core/constants.js";
import { getState, setReminders } from "../core/store.js";
import { reminderRepository } from "../database/reminder-repository.js";
import { generateId } from "../utils/helpers.js";
import { showToast } from "../components/toast.js";

const deliveredInSession = new Set();

export async function loadRemindersFromDatabase() {
  const items = await reminderRepository.getAll();
  setReminders(items);
  return items;
}

export function validateReminderSchedule(scheduledAtIso, taskDeadlineIso) {
  if (!scheduledAtIso) {
    return { isValid: false, error: "Tanggal dan jam pengingat wajib diisi." };
  }

  const reminderDate = new Date(scheduledAtIso);
  if (Number.isNaN(reminderDate.getTime())) {
    return { isValid: false, error: "Format tanggal dan jam pengingat tidak valid." };
  }

  if (taskDeadlineIso) {
    const deadlineDate = new Date(taskDeadlineIso);
    if (!Number.isNaN(deadlineDate.getTime()) && reminderDate.getTime() > deadlineDate.getTime()) {
      return {
        isValid: false,
        error: "Pengingat tidak boleh dijadwalkan setelah deadline tugas.",
      };
    }
  }

  return { isValid: true, scheduledAt: reminderDate.toISOString() };
}

export async function createReminderForTask(task, scheduledAtIso, timezone = DEFAULT_TIMEZONE) {
  if (!task || !task.id) {
    return { ok: false, error: "Tugas tidak valid." };
  }

  if (task.status === "Completed") {
    return { ok: false, error: "Tidak dapat membuat pengingat untuk tugas yang sudah Completed." };
  }

  const check = validateReminderSchedule(scheduledAtIso, task.deadline);
  if (!check.isValid) {
    return { ok: false, error: check.error };
  }

  const { reminders } = getState();
  const isDuplicate = reminders.some(
    (r) =>
      r.taskId === task.id &&
      r.deliveryStatus === "Pending" &&
      r.scheduledAt === check.scheduledAt
  );
  if (isDuplicate) {
    return { ok: false, error: "Pengingat pada waktu tersebut sudah ada untuk tugas ini." };
  }

  const reminder = {
    id: generateId("rem"),
    taskId: task.id,
    scheduledAt: check.scheduledAt,
    timezone: timezone || DEFAULT_TIMEZONE,
    enabled: true,
    deliveryStatus: "Pending", // Pending | Sent | Failed | Cancelled
    deliveredAt: null,
    createdAt: new Date().toISOString(),
  };

  await reminderRepository.save(reminder);
  setReminders([...reminders, reminder]);
  return { ok: true, reminder };
}

export async function cancelReminder(reminderId) {
  const existing = await reminderRepository.getById(reminderId);
  if (!existing) return { ok: false, error: "Pengingat tidak ditemukan." };

  const updated = {
    ...existing,
    enabled: false,
    deliveryStatus: "Cancelled",
  };

  await reminderRepository.save(updated);
  const { reminders } = getState();
  setReminders(reminders.map((r) => (r.id === reminderId ? updated : r)));
  return { ok: true, reminder: updated };
}

export async function deleteReminder(reminderId) {
  await reminderRepository.remove(reminderId);
  const { reminders } = getState();
  setReminders(reminders.filter((r) => r.id !== reminderId));
  return { ok: true };
}

/**
 * Dipanggil setiap kali deadline atau status tugas berubah:
 * - Jika Completed -> batalkan semua reminder Pending
 * - Jika deadline berubah -> batalkan reminder yang melebihi deadline baru
 */
export async function syncRemindersOnTaskChange(updatedTask) {
  if (!updatedTask || !updatedTask.id) return;
  const taskReminders = await reminderRepository.getByTaskId(updatedTask.id);
  let changed = false;

  for (const rem of taskReminders) {
    if (rem.deliveryStatus !== "Pending") continue;

    const shouldCancelCompleted = updatedTask.status === "Completed";
    const exceedsDeadline =
      updatedTask.deadline &&
      new Date(rem.scheduledAt).getTime() > new Date(updatedTask.deadline).getTime();

    if (shouldCancelCompleted || exceedsDeadline) {
      await reminderRepository.save({
        ...rem,
        enabled: false,
        deliveryStatus: "Cancelled",
      });
      changed = true;
    }
  }

  if (changed) {
    await loadRemindersFromDatabase();
  }
}

export async function removeRemindersForTask(taskId) {
  const taskReminders = await reminderRepository.getByTaskId(taskId);
  for (const rem of taskReminders) {
    await reminderRepository.remove(rem.id);
  }
  await loadRemindersFromDatabase();
}

export async function requestBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8() {
  if (typeof Notification === "undefined") {
    return { supported: false, permission: "unsupported" };
  }
  const permission = await Notification.requestPermission();
  return { supported: true, permission };
}

export function getBr9yMnTm4NSzvG9rrwjM2ec8xZgh1cafXH8() {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

/**
 * Pemeriksaan ringan saat aplikasi SEDANG TERBUKA (In-App + Browser Notification).
 * Untuk notifikasi saat aplikasi DITUTUP, gunakan server/push-scheduler.js (Web Push API).
 */
export async function checkDueRemindersWhileOpen() {
  const { tasks, reminders } = getState();
  const nowMs = Date.now();
  let updatedAny = false;

  for (const rem of reminders) {
    if (!rem.enabled || rem.deliveryStatus !== "Pending") continue;
    if (deliveredInSession.has(rem.id)) continue;

    const dueMs = new Date(rem.scheduledAt).getTime();
    if (Number.isNaN(dueMs) || dueMs > nowMs) continue;

    const task = tasks.find((t) => t.id === rem.taskId);
    if (!task || task.status === "Completed") {
      await reminderRepository.save({
        ...rem,
        enabled: false,
        deliveryStatus: "Cancelled",
      });
      updatedAny = true;
      continue;
    }

    deliveredInSession.add(rem.id);

    // Lapisan 1: In-App Notification
    showToast({
      title: `Pengingat: ${task.title}`,
      message: `Kategori ${task.category} • Prioritas ${task.priority}`,
    });

    // Lapisan 2: Browser Notification API (jika diizinkan)
    let deliveryStatus = "Sent";
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification(`TASKORA — ${task.title}`, {
          body: `Pengingat tugas (${task.category} • ${task.priority})`,
          tag: rem.id, // Cegah duplicate notification di level OS/browser
        });
      } catch {
        deliveryStatus = "Failed";
      }
    }

    await reminderRepository.save({
      ...rem,
      enabled: false,
      deliveryStatus,
      deliveredAt: deliveryStatus === "Sent" ? new Date().toISOString() : null,
    });
    updatedAny = true;
  }

  if (updatedAny) {
    await loadRemindersFromDatabase();
  }
}