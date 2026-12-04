/*
 * The time clock's push worker (30 November 2026), registered by the clock
 * with the scope /medarbejder, only when the employee switches notices on.
 *
 * It shows a notice and opens the clock when the notice is tapped. It has no
 * fetch handler on purpose: it never answers a request and never keeps a
 * copy of a page, so the clock stays network-only, as the site's own worker
 * (public/sw.js) leaves it. A notice says what kind of thing is waiting,
 * never what it says.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" ? data.title.slice(0, 60) : "Kestro stempelur";
  const body =
    typeof data.body === "string" ? data.body.slice(0, 140) : "Der er nyt i stempeluret.";
  const url =
    typeof data.url === "string" && /^\/medarbejder(#[a-z]+)?$/.test(data.url)
      ? data.url
      : "/medarbejder";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon/192",
      badge: "/icon/192",
      tag: typeof data.kind === "string" ? data.kind.slice(0, 20) : "stempelur",
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/medarbejder";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).pathname.startsWith("/medarbejder") && "focus" in client) {
          if ("navigate" in client) await client.navigate(url).catch(() => {});
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
