"use client";

import { useEffect } from "react";

// Registra /sw.js solo en producción para no interferir con el hot reload de `next dev`.
export function ServiceWorkerRegistration() {
  // Al tocar un aviso con la app abierta, sw.js pide ir a su origen (solo rutas internas).
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      const url = event.data?.type === "sirvo:navigate" ? event.data.url : null;
      if (typeof url === "string" && url.startsWith("/") && !url.startsWith("//") && !url.includes("\\")) window.location.assign(url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error: unknown) => {
      console.error("No se pudo registrar el service worker", error);
    });
  }, []);

  return null;
}
