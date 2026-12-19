/* global self */
// Service worker mínimo: solo notificaciones push. No cachea ni intercepta fetch (RN-03).
const DEFAULT_URL = "/mesero";

// Solo rutas internas: evita que una notificación abra un sitio externo (el navegador lee "/\x" como "//x").
function safeUrl(url) {
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") && !url.includes("\\") ? url : DEFAULT_URL;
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
      // La app ya abierta va al origen del aviso (p. ej. /mesero?sesion=<id>) en vez de solo enfocarse.
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const client = windows[0];
      if (!client) return self.clients.openWindow(url);
      await client.focus();
      try {
        // navigate() solo sirve en ventanas que controla este service worker; si no, la app navega al recibir el mensaje.
        if (await client.navigate(url)) return;
      } catch {
        // sigue con el mensaje
      }
      client.postMessage({ type: "sirvo:navigate", url });
    })(),
  );
});
