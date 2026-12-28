self.addEventListener("push", (event) => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {
      title: "Super Mini Mart",
      body: event.data?.text() || "You have a new update.",
    };
  }

  const title = data.title || "Super Mini Mart";

  const options = {
    body: data.body || "You have a new notification.",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    data: {
      url: data.url || "/",
    },
    tag: data.tag || "smm-notification",
    renotify: false,
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url || "/",
    self.location.origin
  );

  if (targetUrl.origin !== self.location.origin) return;

  event.waitUntil(
    clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          client.navigate(targetUrl.href);
          return client.focus();
        }
      }

      return clients.openWindow(targetUrl.href);
    })
  );
});