import { withStore, STORES } from "./database.js";

export const reminderRepository = {
  async getAll() {
    let items = [];
    await withStore(STORES.REMINDERS, "readonly", (store) => {
      const req = store.getAll();
      req.onsuccess = () => {
        items = Array.isArray(req.result) ? req.result : [];
      };
    });
    return items.sort(
      (a, b) => new Date(a.scheduledAt || 0) - new Date(b.scheduledAt || 0)
    );
  },

  async getById(id) {
    let found = null;
    await withStore(STORES.REMINDERS, "readonly", (store) => {
      const req = store.get(id);
      req.onsuccess = () => {
        found = req.result ?? null;
      };
    });
    return found;
  },

  async getByTaskId(taskId) {
    let items = [];
    await withStore(STORES.REMINDERS, "readonly", (store) => {
      const index = store.index("by_task_id");
      const req = index.getAll(taskId);
      req.onsuccess = () => {
        items = Array.isArray(req.result) ? req.result : [];
      };
    });
    return items.sort(
      (a, b) => new Date(a.scheduledAt || 0) - new Date(b.scheduledAt || 0)
    );
  },

  async save(reminder) {
    await withStore(STORES.REMINDERS, "readwrite", (store) => {
      store.put(reminder);
    });
    return reminder;
  },

  async remove(id) {
    await withStore(STORES.REMINDERS, "readwrite", (store) => {
      store.delete(id);
    });
  },
};