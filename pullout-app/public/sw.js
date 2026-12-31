/* PullOut service worker — Web Push handling only.
 * Deliberately does NOT cache app assets, so it can never serve a stale
 * version of PullOut. Network requests pass straight through.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (_err) {
    data = { title: "PullOut", body: event.data ? event.data.text() : "" };
  }
  const scope = self.registration.scope;
  const title = data.title || "PullOut";
  const options = {
    body: data.body || "",
    icon: new URL("icon.svg", scope).href,
    badge: new URL("icon.svg", scope).href,
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    data: { url: data.url || "#/college" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const scope = self.registration.scope;
  const target = new URL(event.notification.data?.url || "#/college", scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if (client.url.startsWith(scope)) {
          if ("navigate" in client) client.navigate(target).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
