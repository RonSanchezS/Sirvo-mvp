/* global self */
// Service worker mínimo: solo notificaciones push. No cachea ni intercepta fetch (RN-03).
const DEFAULT_URL = "/mesero";

// Solo rutas internas: evita que una notificación abra un sitio externo.
function safeUrl(url) {
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") ? url : DEFAULT_URL;
}

function readPayload(event) {
  if (!event.data) return {};
  try {
    return event.data.json() ?? {};
  } catch {
    return { body: event.data.text() };
  }
}

self.addEventListener("push", (event) => {
  const { title = "Sirvo", body = "", kind = "aviso", id = "", url } = readPayload(event);
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      data: { url: safeUrl(url) },
      tag: `${kind}:${id}`,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data?.url);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.length > 0) return windows[0].focus();
      return self.clients.openWindow(url);
    })(),
  );
});
