const CACHE_NAME = "taskora-static-v4";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/main.css",
  "./css/tokens.css",
  "./css/reset.css",
  "./css/typography.css",
  "./css/layout.css",
  "./css/components.css",
  "./css/pages/dashboard.css",
  "./css/pages/tasks.css",
  "./css/pages/calendar.css",
  "./css/responsive.css",
  "./css/pages/analytics.css",
  "./js/app.js",
  "./js/core/constants.js",
  "./js/core/event-bus.js",
  "./js/core/store.js",
  "./js/database/database.js",
  "./js/database/task-repository.js",
  "./js/database/reminder-repository.js",
  "./js/database/backup.js",
  "./js/services/task-service.js",
  "./js/services/sync-service.js",
  "./js/services/reminder-service.js",
  "./js/components/task-card.js",
  "./js/components/toast.js",
  "./js/modules/inbox/inbox-view.js",
  "./js/modules/tasks/tasks-view.js",
  "./js/modules/tasks/task-detail-view.js",
  "./js/modules/calendar/calendar-view.js",
  "./js/modules/board/board-view.js",
  "./js/modules/settings/settings-view.js",
  "./js/utils/helpers.js",
  "./js/utils/validation.js",
  "./js/services/analytics-service.js",
  "./js/modules/analytics/analytics-view.js",
  "./icons/icon-192.jpeg",
  "./icons/icon-512.jpeg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cachedResponse);

      return cachedResponse || networkFetch;
    })
  );
});

// Lapisan 3: Web Push Notification (dikirim oleh backend scheduler)
self.addEventListener("push", (event) => {
  let payload = {
    title: "TASKORA Reminder",
    body: "Kamu memiliki pengingat tugas.",
    tag: "taskora-reminder",
    url: "./",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      data: { url: payload.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "./";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
      return undefined;
    })
  );
});