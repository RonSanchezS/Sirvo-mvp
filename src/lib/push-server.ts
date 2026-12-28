import "server-only";

import { createHash, timingSafeEqual } from "node:crypto";

export const PUSH_MAX_ATTEMPTS = 5;

/** RN-02: compara en tiempo constante. Hashear iguala los largos, así timingSafeEqual nunca lanza. */
export function secretMatches(received: string | null, expected: string | undefined): boolean {
  if (!received || !expected) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(received), digest(expected));
}

/** 404/410: el servicio de push dice que la suscripción ya no existe y hay que borrarla. */
export function isGoneSubscription(error: unknown): boolean {
  const status = statusOf(error);
  return status === 404 || status === 410;
}

const statusOf = (error: unknown) => (error as { statusCode?: number } | null)?.statusCode;

/** Red, 429 o 5xx: puede salir bien si se repite. Otro 4xx (p. ej. clave VAPID distinta) no cambia al instante. */
export function isTransientFailure(error: unknown): boolean {
  const status = statusOf(error);
  return !status || status === 429 || status >= 500;
}

/** «servicio código motivo» para el log. El endpoint identifica al dispositivo: solo se usa su host. */
export function describePushFailure(endpoint: string, error: unknown): string {
  const { body, message } = (error ?? {}) as { body?: string; message?: string };
  let reason = body || message || "";
  try {
    reason = JSON.parse(reason).reason ?? reason; // Apple responde {"reason": "..."}
  } catch {
    // Google y otros responden texto.
  }
  const safe = String(reason).replace(/https?:\/\/\S+|[\w-]{32,}/g, "…").slice(0, 200);
  return `${new URL(endpoint).hostname} ${statusOf(error) ?? "red"} ${safe}`;
}

export function vapidDetails() {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return subject && publicKey && privateKey ? { subject, publicKey, privateKey } : null;
}
