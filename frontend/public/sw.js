// No fetch handler: pages and data always come from the server so nobody sees a stale roster.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const message = event.data ? event.data.json() : {};
  event.waitUntil(
    // An empty title is sent on purpose: the phone then shows only the app name above the body.
    self.registration.showNotification(message.title ?? "장복인간", {
      body: message.body || "",
      icon: "/icon-192.png",
      badge: "/badge-96.png",
      tag: message.tag,
      data: { url: message.url || "/sharing-shop" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
