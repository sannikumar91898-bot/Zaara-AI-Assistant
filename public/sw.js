/* Zaara service worker — Phase 8 PWA offline shell.
   Honest scope: app pages + static assets cached for offline opening;
   /api/* is NEVER cached (replies, voice and connectors are live only).
   No push handler claims server push — that is not set up yet. */
const CACHE = "zaara-shell-v2";
const SHELL = ["/chat", "/settings", "/connectors", "/workers", "/browser", "/offline", "/manifest.webmanifest", "/icons/192", "/icons/512", "/avatar/zaara-face.webp"];

self.addEventListener("install", (event) => {
  // Each shell file is cached on its own: one missing file must not
  // sink the whole offline shell (addAll is all-or-nothing).
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // live only, never cached

  if (event.request.mode === "navigate") {
    // Network first so updates arrive; offline falls back to the
    // cached page, then the honest offline page.
    event.respondWith(
      fetch(event.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match(event.request).then((hit) => hit || caches.match("/offline")))
    );
    return;
  }

  // Static assets: cache first, refresh in the background.
  event.respondWith(
    caches.match(event.request).then((hit) => {
      const refresh = fetch(event.request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => hit);
      return hit || refresh;
    })
  );
});

/* Local notification tap: focus Zaara. (Local test notifications only;
   server push is not set up — see Settings > Install app.) */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const c of clients) if ("focus" in c) return c.focus();
      return self.clients.openWindow("/chat");
    })
  );
});

/* Phase 23 Web Push door: shows a notification ONLY if a real push
   arrives (server VAPID + backend store set up by owner). No push
   is claimed or faked while that setup is missing. */
self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const title = typeof data.title === "string" ? data.title : "Zaara";
  const body = typeof data.body === "string" ? data.body : "";
  event.waitUntil(self.registration.showNotification(title, { body, icon: "/icons/192" }));
});
