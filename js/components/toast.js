import { escapeHtml } from "../utils/helpers.js";

function ensureToastContainer() {
  let container = document.getElementById("taskora-toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "taskora-toast-container";
    container.setAttribute("aria-live", "polite");
    container.setAttribute("aria-atomic", "true");
    container.style.position = "fixed";
    container.style.right = "16px";
    container.style.bottom = "88px";
    container.style.zIndex = "95";
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.gap = "8px";
    container.style.maxWidth = "min(340px, calc(100vw - 32px))";
    document.body.appendChild(container);
  }
  return container;
}

export function showToast({ title = "TASKORA", message = "", duration = 4500 } = {}) {
  const container = ensureToastContainer();
  const toast = document.createElement("div");
  toast.className = "glass-card";
  toast.style.padding = "12px 14px";
  toast.style.borderRadius = "16px";
  toast.style.background = "rgba(14, 47, 46, 0.94)";
  toast.style.border = "1px solid rgba(189, 233, 217, 0.45)";
  toast.style.boxShadow = "0 14px 28px rgba(4, 18, 18, 0.45)";

  toast.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
      <div>
        <strong style="display:block;font-size:0.875rem;color:#BDE9D9;">${escapeHtml(title)}</strong>
        <span style="font-size:0.8125rem;color:#E9F3EF;">${escapeHtml(message)}</span>
      </div>
      <button type="button" aria-label="Tutup notifikasi" style="color:#E9F3EF;background:transparent;border:0;cursor:pointer;font-size:0.875rem;">✕</button>
    </div>
  `;

  const closeBtn = toast.querySelector("button");
  closeBtn?.addEventListener("click", () => toast.remove());

  container.appendChild(toast);

  if (duration > 0) {
    window.setTimeout(() => {
      if (toast.isConnected) toast.remove();
    }, duration);
  }
}