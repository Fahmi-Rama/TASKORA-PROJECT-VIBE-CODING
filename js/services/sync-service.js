import { eventBus } from "../core/event-bus.js";
import { syncQueueRepository, taskRepository } from "../database/task-repository.js";
import { generateId } from "../utils/helpers.js";

let pendingCount = 0;
let isFlushing = false;

export function getSyncState() {
  return {
    isOnline: typeof navigator !== "undefined" ? Boolean(navigator.onLine) : true,
    pendingCount,
    isFlushing,
  };
}

function emitSyncStatus() {
  eventBus.emit("sync:status", getSyncState());
}

export async function refreshSyncQueueCount() {
  try {
    const items = await syncQueueRepository.getAll();
    pendingCount = items.length;
  } catch {
    pendingCount = 0;
  }
  emitSyncStatus();
  return pendingCount;
}

export async function recordMutationForSync({ operation, entityType = "task", entityId, payload = null }) {
  const isOnline = typeof navigator !== "undefined" ? Boolean(navigator.onLine) : true;
  if (isOnline) {
    return null;
  }

  const entry = {
    id: generateId("sync"),
    operation, // "create" | "update" | "delete"
    entityType,
    entityId,
    payload,
    createdAt: new Date().toISOString(),
  };

  await syncQueueRepository.enqueue(entry);
  await refreshSyncQueueCount();
  return entry;
}

export async function flushSyncQueue() {
  if (isFlushing) return;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    emitSyncStatus();
    return;
  }

  isFlushing = true;
  emitSyncStatus();

  try {
    const queue = await syncQueueRepository.getAll();
    for (const item of queue) {
      // Verifikasi integritas lokal di IndexedDB sebelum menandai antrean selesai diproses
      if (item.entityType === "task") {
        if (item.operation === "create" || item.operation === "update") {
          const current = await taskRepository.getById(item.entityId);
          if (!current && item.payload) {
            await taskRepository.save(item.payload);
          }
        } else if (item.operation === "delete") {
          await taskRepository.remove(item.entityId);
        }
      }
      await syncQueueRepository.remove(item.id);
    }
  } finally {
    isFlushing = false;
    await refreshSyncQueueCount();
    eventBus.emit("sync:flushed");
  }
}