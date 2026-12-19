import { DEFAULT_TIMEZONE } from "../core/constants.js";

export const DB_NAME = "taskora_db";
export const DB_VERSION = 2;

export const STORES = {
  TASKS: "tasks",
  REMINDERS: "reminders",
  SETTINGS: "settings",
  SYNC_QUEUE: "sync_queue",
};

const DEFAULT_SETTINGS = {
  id: "user_settings",
  theme: "teal-glass",
  notificationPermission: "default",
  defaultTimezone: DEFAULT_TIMEZONE,
  defaultReminder: null,
  preferences: {
    profileName: "Pengguna",
  },
  updatedAt: new Date().toISOString(),
};

function ensureSchema(db, transaction) {
  if (!db.objectStoreNames.contains(STORES.TASKS)) {
    const taskStore = db.createObjectStore(STORES.TASKS, { keyPath: "id" });
    taskStore.createIndex("by_status", "status", { unique: false });
    taskStore.createIndex("by_category", "category", { unique: false });
    taskStore.createIndex("by_deadline", "deadline", { unique: false });
    taskStore.createIndex("by_created_at", "createdAt", { unique: false });
  }

  if (!db.objectStoreNames.contains(STORES.REMINDERS)) {
    const reminderStore = db.createObjectStore(STORES.REMINDERS, { keyPath: "id" });
    reminderStore.createIndex("by_task_id", "taskId", { unique: false });
    reminderStore.createIndex("by_scheduled_at", "scheduledAt", { unique: false });
    reminderStore.createIndex("by_status", "deliveryStatus", { unique: false });
  }

  if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
    const settingsStore = db.createObjectStore(STORES.SETTINGS, { keyPath: "id" });
    settingsStore.put({
      ...DEFAULT_SETTINGS,
      updatedAt: new Date().toISOString(),
    });
  }

  if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
    const syncStore = db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: "id" });
    syncStore.createIndex("by_created_at", "createdAt", { unique: false });
    syncStore.createIndex("by_entity_id", "entityId", { unique: false });
  }

  void transaction;
}

function runMigrations(db, oldVersion, newVersion, transaction) {
  if (oldVersion < 1) {
    ensureSchema(db, transaction);
  }
  if (oldVersion < 2 && newVersion >= 2) {
    ensureSchema(db, transaction);
  }
}

let dbPromise = null;

export function openDatabase() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB tidak didukung di browser ini."));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      runMigrations(
        db,
        event.oldVersion,
        event.newVersion ?? DB_VERSION,
        event.target.transaction
      );
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error("Gagal membuka database IndexedDB."));
    };

    request.onblocked = () => {
      reject(
        new Error("Pembukaan database terblokir oleh tab lain. Tutup tab lama lalu coba lagi.")
      );
    };
  });

  return dbPromise;
}

export async function withStore(storeName, mode, operation) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);

    let result;
    try {
      result = operation(store, tx);
    } catch (err) {
      reject(err);
      return;
    }

    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error(`Transaksi gagal pada store "${storeName}".`));
    tx.onabort = () =>
      reject(tx.error || new Error(`Transaksi dibatalkan pada store "${storeName}".`));
  });
}

export { DEFAULT_SETTINGS };