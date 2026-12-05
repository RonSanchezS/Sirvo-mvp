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
  const status = (error as { statusCode?: unknown } | null)?.statusCode;
  return status === 404 || status === 410;
}

export function vapidDetails() {
  const subject = process.env.VAPID_SUBJECT;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return subject && publicKey && privateKey ? { subject, publicKey, privateKey } : null;
}
