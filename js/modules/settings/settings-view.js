import { DB_NAME, DB_VERSION } from "../../database/database.js";
import { settingsRepository } from "../../database/task-repository.js";
import { createBackupPayload, downloadBackupFile, restoreFromBackupText } from "../../database/backup.js";
import { setTasks, setSelectedTaskId } from "../../core/store.js";
import { escapeHtml } from "../../utils/helpers.js";

export function initSettingsView({ onDataRestored } = {}) {
  const container = document.getElementById("view-settings");
  if (!container) return () => {};

  let statusMessage = "";
  let statusType = "info";

  async function render() {
    let settings;
    try {
      settings = await settingsRepository.get();
    } catch {
      settings = {
        theme: "teal-glass",
        defaultTimezone: "Asia/Jakarta",
        preferences: { profileName: "Pengguna" },
      };
    }

    const profileName = settings.preferences?.profileName || "Pengguna";

    container.innerHTML = `
      <div class="panel glass-card">
        <div class="panel__header">
          <div>
            <h2 class="panel__title">Settings &amp; Profile</h2>
            <p class="panel__subtitle">Penyimpanan lokal IndexedDB, preferensi dasar, serta backup &amp; restore JSON</p>
          </div>
          <span class="badge badge--mint">Phase 03</span>
        </div>

        <div class="settings-preview">
          <div class="settings-row">
            <div>
              <strong>Database Lokal (IndexedDB)</strong>
              <p class="panel__note">DB: ${escapeHtml(DB_NAME)} (v${escapeHtml(String(DB_VERSION))}) • Stores: tasks, reminders, settings</p>
            </div>
            <span class="badge badge--outline">Persisten</span>
          </div>

          <div class="settings-row">
            <div>
              <strong>Identitas Visual</strong>
              <p class="panel__note">Teal Glassmorphism (${escapeHtml(settings.theme || "teal-glass")})</p>
            </div>
            <span class="badge badge--outline">Aktif</span>
          </div>

          <div class="settings-row">
            <div>
              <strong>Timezone Default</strong>
              <p class="panel__note">${escapeHtml(settings.defaultTimezone || "Asia/Jakarta")}</p>
            </div>
            <span class="badge badge--outline">WIB</span>
          </div>
        </div>

        <form class="settings-form" data-settings-form>
          <div class="task-form-grid">
            <div class="form-field">
              <label class="form-label" for="settings-profile-name">Nama Profil</label>
              <input
                id="settings-profile-name"
                name="profileName"
                type="text"
                class="input-glass"
                value="${escapeHtml(profileName)}"
              />
            </div>

            <div class="form-field">
              <label class="form-label" for="settings-timezone">Timezone Default</label>
              <select id="settings-timezone" name="defaultTimezone" class="select-glass">
                <option value="Asia/Jakarta" ${settings.defaultTimezone === "Asia/Jakarta" ? "selected" : ""}>Asia/Jakarta (WIB)</option>
                <option value="Asia/Makassar" ${settings.defaultTimezone === "Asia/Makassar" ? "selected" : ""}>Asia/Makassar (WITA)</option>
                <option value="Asia/Jayapura" ${settings.defaultTimezone === "Asia/Jayapura" ? "selected" : ""}>Asia/Jayapura (WIT)</option>
              </select>
            </div>
          </div>

          <div class="task-card__actions">
            <button type="submit" class="btn btn--primary btn--sm">Simpan Preferensi</button>
          </div>
        </form>

        <div class="panel__header">
          <div>
            <h3 class="panel__title">Backup &amp; Restore</h3>
            <p class="panel__subtitle">Ekspor data tugas ke file JSON atau pulihkan dari backup yang valid</p>
          </div>
        </div>

        <div class="task-card__btn-group">
          <button type="button" class="btn btn--secondary btn--sm" data-export-backup>
            Export Backup (JSON)
          </button>

          <label class="btn btn--secondary btn--sm" style="cursor: pointer;">
            <span>Import / Restore JSON</span>
            <input type="file" accept="application/json,.json" data-import-backup hidden />
          </label>
        </div>

        ${
          statusMessage
            ? `<p class="${statusType === "error" ? "form-error" : "panel__note"}" role="status">${escapeHtml(statusMessage)}</p>`
            : ""
        }
      </div>
    `;

    const form = container.querySelector("[data-settings-form]");
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const nextName = (form.elements.profileName.value || "").trim() || "Pengguna";
        const nextTz = form.elements.defaultTimezone.value || "Asia/Jakarta";
        await settingsRepository.save({
          defaultTimezone: nextTz,
          preferences: { profileName: nextName },
        });
        statusType = "info";
        statusMessage = "Preferensi berhasil disimpan ke IndexedDB.";
        onDataRestored?.();
        await render();
      } catch (err) {
        statusType = "error";
        statusMessage = err?.message || "Gagal menyimpan preferensi.";
        await render();
      }
    });

    container.querySelector("[data-export-backup]")?.addEventListener("click", async () => {
      try {
        const payload = await createBackupPayload();
        downloadBackupFile(payload);
        statusType = "info";
        statusMessage = `Backup berhasil diunduh (${payload.data.tasks.length} tugas).`;
        await render();
      } catch (err) {
        statusType = "error";
        statusMessage = err?.message || "Gagal membuat backup JSON.";
        await render();
      }
    });

    const fileInput = container.querySelector("[data-import-backup]");
    fileInput?.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const result = await restoreFromBackupText(text);
        if (!result.ok) {
          statusType = "error";
          statusMessage = result.error;
          await render();
          return;
        }

        setTasks(result.tasks);
        setSelectedTaskId(result.tasks[0]?.id ?? null);
        statusType = "info";
        statusMessage = `Restore berhasil: ${result.restoredCount} tugas dimuat ulang ke IndexedDB.`;
        onDataRestored?.();
        await render();
      } catch (err) {
        statusType = "error";
        statusMessage = err?.message || "Gagal membaca atau memulihkan berkas backup.";
        await render();
      } finally {
        fileInput.value = "";
      }
    });
  }

  render();
  return render;
}