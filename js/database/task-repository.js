import { openDatabase, withStore, STORES, DEFAULT_SETTINGS } from "./database.js";

function promisifyRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Permintaan IndexedDB gagal."));
  });
}

export const taskRepository = {
  async getAll() {
    let items = [];
    await withStore(STORES.TASKS, "readonly", (store) => {
      const req = store.getAll();
      req.onsuccess = () => {
        items = Array.isArray(req.result) ? req.result : [];
      };
    });
    return items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  },

  async getById(id) {
    let found = null;
    await withStore(STORES.TASKS, "readonly", (store) => {
      const req = store.get(id);
      req.onsuccess = () => {
        found = req.result ?? null;
      };
    });
    return found;
  },

  async save(task) {
    await withStore(STORES.TASKS, "readwrite", (store) => {
      store.put(task);
    });
    return task;
  },

  async remove(id) {
    await withStore(STORES.TASKS, "readwrite", (store) => {
      store.delete(id);
    });
  },

  async replaceAll(tasks = []) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORES.TASKS, "readwrite");
      const store = tx.objectStore(STORES.TASKS);
      store.clear();
      for (const task of tasks) {
        store.put(task);
      }
      tx.oncomplete = () => resolve(tasks);
      tx.onerror = () => reject(tx.error || new Error("Gagal mengganti daftar tugas di IndexedDB."));
    });
  },
};

export const settingsRepository = {
  async get() {
    let current = null;
    await withStore(STORES.SETTINGS, "readonly", (store) => {
      const req = store.get(DEFAULT_SETTINGS.id);
      req.onsuccess = () => {
        current = req.result ?? null;
      };
    });

    if (current) return current;

    const initial = {
      ...DEFAULT_SETTINGS,
      updatedAt: new Date().toISOString(),
    };
    await this.save(initial);
    return initial;
  },

  async save(settingsPatch = {}) {
    const existing = await this.get();
    const merged = {
      ...DEFAULT_SETTINGS,
      ...existing,
      ...settingsPatch,
      id: DEFAULT_SETTINGS.id,
      preferences: {
        ...DEFAULT_SETTINGS.preferences,
        ...(existing.preferences || {}),
        ...(settingsPatch.preferences || {}),
      },
      updatedAt: new Date().toISOString(),
    };

    await withStore(STORES.SETTINGS, "readwrite", (store) => {
      store.put(merged);
    });

    return merged;
  },
};

export const syncQueueRepository = {
  async getAll() {
    let items = [];
    await withStore(STORES.SYNC_QUEUE, "readonly", (store) => {
      const req = store.getAll();
      req.onsuccess = () => {
        items = Array.isArray(req.result) ? req.result : [];
      };
    });
    return items.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  },

  async enqueue(item) {
    await withStore(STORES.SYNC_QUEUE, "readwrite", (store) => {
      store.put(item);
    });
    return item;
  },

  async remove(id) {
    await withStore(STORES.SYNC_QUEUE, "readwrite", (store) => {
      store.delete(id);
    });
  },

  async clear() {
    await withStore(STORES.SYNC_QUEUE, "readwrite", (store) => {
      store.clear();
    });
  },
};

export { promisifyRequest };