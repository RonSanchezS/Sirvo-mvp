import { callRpc } from "./rpc";

/** RN-05: el mesero pospuso el onboarding; se le sigue mostrando un aviso en /mesero. */
export const PUSH_LATER_KEY = "sirvo:avisos-despues";

export type PushState = {
  ios: boolean;
  standalone: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
  /** Por qué falló volver a guardar la suscripción al abrir la app. */
  problem?: Exclude<EnableResult, "ok">;
};

export const isIos = (userAgent: string) => /iPhone|iPad|iPod/.test(userAgent);
/** En iPhone el push solo existe con la app agregada a la pantalla de inicio. */
export const needsInstall = (s: PushState) => s.ios && !s.standalone;
export const onboardingDone = (s: PushState) => !needsInstall(s) && s.permission === "granted" && s.subscribed;

/** La clave VAPID pública llega en base64url; pushManager.subscribe pide los bytes. */
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const raw = atob((base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const pushSupported = () =>
  typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export async function readPushState(): Promise<PushState> {
  const standalone = window.matchMedia("(display-mode: standalone)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const base = { ios: isIos(navigator.userAgent), standalone };
  if (!pushSupported()) return { ...base, permission: "unsupported", subscribed: false };
  const registration = await navigator.serviceWorker.getRegistration();
  const subscribed = Boolean(await registration?.pushManager.getSubscription());
  return { ...base, permission: Notification.permission, subscribed };
}

export type EnableResult = "ok" | "denied" | "dismissed" | "unsupported" | "not_configured" | "worker" | "service" | "session" | "network" | "save";
/** RN-01: llamar solo desde un gesto del usuario (requestPermission va primero, sin awaits antes). */
export async function enablePush(): Promise<EnableResult> {
  if (!pushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "dismissed";
  return syncPush();
}

/**
 * Con el permiso ya dado: registra el service worker, obtiene una suscripción válida para esta clave y la guarda a
 * nombre de quien está logueado. Se llama también al abrir la app, para que el servidor no quede con una suscripción
 * vieja (borrada por 404/410 o de otra persona) mientras la pantalla dice "Avisos activados".
 */
export async function syncPush(): Promise<EnableResult> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!pushSupported()) return "unsupported";
  if (Notification.permission !== "granted") return "denied";
  if (!key) {
    console.warn("[push] NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing");
    return "not_configured";
  }
  let step: "worker" | "service" = "worker";
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    // `ready` nunca falla: sin este límite, un service worker que no arranca dejaba el botón en "Activando…".
    const registration = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("service worker timeout")), 10_000)),
    ]);
    step = "service";
    const subscription = await subscribe(registration.pushManager, urlBase64ToUint8Array(key));
    const { endpoint, keys } = subscription.toJSON();
    const result = await callRpc("save_push_subscription", {
      p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_user_agent: navigator.userAgent,
    });
    if (!result.ok) console.warn("[push] save failed", result.code);
    if (result.ok) return "ok";
    return result.code === "network" ? "network" : result.code === "forbidden" || result.code === "not_authenticated" ? "session" : "save";
  } catch (error) {
    console.warn("[push] enable failed", step, error);
    return step;
  }
}

const sameKey = (a: ArrayBuffer | null | undefined, b: Uint8Array) =>
  !!a && a.byteLength === b.byteLength && new Uint8Array(a).every((x, i) => x === b[i]);

/**
 * Reusa la suscripción del navegador si es de esta clave VAPID; si es de otra (p. ej. creada antes de instalar la app
 * o con una clave anterior), subscribe() lanza InvalidStateError: se da de baja y se crea de nuevo.
 */
export async function subscribe(manager: PushManager, key: Uint8Array<ArrayBuffer>): Promise<PushSubscription> {
  const current = await manager.getSubscription();
  if (current && sameKey(current.options.applicationServerKey, key)) return current;
  if (current) await current.unsubscribe();
  return manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
}
