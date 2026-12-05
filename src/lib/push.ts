import { callRpc } from "./rpc";

/** RN-05: el mesero pospuso el onboarding; se le sigue mostrando un aviso en /mesero. */
export const PUSH_LATER_KEY = "sirvo:avisos-despues";

export type PushState = {
  ios: boolean;
  standalone: boolean;
  permission: NotificationPermission | "unsupported";
  subscribed: boolean;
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

export type EnableResult = "ok" | "denied" | "unsupported" | "error";

/** RN-01: llamar solo desde un gesto del usuario (requestPermission va primero, sin awaits antes). */
export async function enablePush(): Promise<EnableResult> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!pushSupported()) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  if (!key) return "error";
  try {
    await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key),
    });
    const { endpoint, keys } = subscription.toJSON();
    const result = await callRpc("save_push_subscription", {
      p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_user_agent: navigator.userAgent,
    });
    return result.ok ? "ok" : "error";
  } catch {
    return "error";
  }
}
