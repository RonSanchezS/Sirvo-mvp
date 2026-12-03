import { createHmac } from "node:crypto";

// D4: se prueba en F1.5 que Supabase Auth acepta este dominio; si no, ver docs/decisiones-tecnicas.md.
export const STAFF_EMAIL_DOMAIN = "staff.sirvo.invalid";

export function staffEmail(staffId: string): string {
  return `staff-${staffId}@${STAFF_EMAIL_DOMAIN}`;
}

export function derivePassword(staffId: string, pin: string): string {
  const pepper = process.env.STAFF_PIN_PEPPER;
  if (!pepper) throw new Error("Falta configurar STAFF_PIN_PEPPER.");

  return createHmac("sha256", pepper).update(`${staffId}:${pin}`).digest("base64url");
}

export type PinValidation = { ok: true } | { ok: false; code: "pin_invalid" | "pin_weak" };

export function validatePin(pin: string): PinValidation {
  if (!/^\d{4,6}$/.test(pin)) return { ok: false, code: "pin_invalid" };

  const steps = [...pin].slice(1).map((digit, i) => Number(digit) - Number(pin[i]));
  const repeated = steps.every((step) => step === 0);
  const sequence = steps.every((step) => step === 1) || steps.every((step) => step === -1);

  return repeated || sequence ? { ok: false, code: "pin_weak" } : { ok: true };
}
