"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { createTenant } from "@/lib/sirvo/create-tenant";
import { requireSirvoAdmin } from "@/lib/sirvo/admin";

export type ActionState = { error?: string; success?: string; email?: string; password?: string };
const FIELDS: Record<string, string> = {
  organization: "organización", local: "nombre del local", slug: "identificador del local (minúsculas, números y guiones)",
  owner: "nombre del dueño", email: "correo del dueño", phone: "celular del dueño (8 dígitos)", planId: "plan",
};

export async function createClientAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const values = Object.fromEntries(form);
  if (values.period !== "mensual" && values.period !== "anual") { await requireSirvoAdmin(); return { error: "Selecciona un periodo válido." }; }
  const result = await createTenant({
    organization: String(values.organization ?? ""), local: String(values.local ?? ""),
    slug: String(values.slug ?? ""), owner: String(values.owner ?? ""), email: String(values.email ?? ""),
    phone: String(values.phone ?? ""), planId: String(values.planId ?? ""),
    period: values.period, founder: values.founder === "on",
  });
  if (!result.ok) {
    if (result.error === "invalid") return { error: `Revisa este dato: ${FIELDS[result.field] ?? "formulario"}.` };
    return { error: {
      email_taken: "Ese correo ya tiene una cuenta. Usa otro correo para el dueño.",
      slug_taken: "Ese identificador del local ya existe. Elige otro.",
      auth: "No se creó el acceso del dueño: falló el servicio de cuentas. Intenta de nuevo en un momento.",
      creation: "No se creó el cliente: la base rechazó los datos. Revisa el plan y vuelve a intentar.",
      reconciliation: "Se cortó la conexión y no sabemos si el alta terminó. Recarga la lista antes de reintentar.",
    }[result.error] };
  }
  revalidatePath("/sirvo");
  return { success: "Cliente creado. Guarda estos datos ahora: la contraseña no volverá a mostrarse.", email: result.email, password: result.password };
}

export async function paymentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const client = await requireSirvoAdmin();
  const schema = z.object({ subscription: z.uuid(), amount: z.string().regex(/^\d{1,9}(?:[,.]\d{1,2})?$/),
    method: z.enum(["qr", "transferencia"]), reference: z.string().max(200), start: z.iso.date(), end: z.iso.date() });
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].path[0] === "amount" ? "El monto no es válido. Ej.: 250,00" : "Completa el método y las dos fechas del periodo." };
  if (parsed.data.end <= parsed.data.start) return { error: "El fin del periodo debe ser posterior al inicio." };
  const v = parsed.data; const [whole, fractional = ""] = v.amount.replace(",", ".").split(".");
  const amount = Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
  if (amount <= 0) return { error: "El monto debe ser mayor que cero." };
  const { error } = await client.rpc("sirvo_register_subscription_payment", { p_subscription_id: v.subscription,
    p_amount_cents: amount, p_method: v.method, p_reference: v.reference, p_period_start: v.start, p_period_end: v.end });
  // Con monto, método y fechas ya validados, invalid_state es el periodo repetido.
  if (error?.message === "invalid_state") return { error: "Ya hay un pago registrado para ese periodo. Cambia las fechas." };
  if (error) return { error: `No sabemos si el pago se registró. Recarga antes de reintentar. ${getErrorMessage(dbErrorCode(error))}` };
  revalidatePath("/sirvo");
  // El periodo termina a las 00:00 de su fecha final en Bolivia, igual que en la base; en-CA da AAAA-MM-DD.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz" }).format(new Date());
  return { success: v.end <= today ? "Cobro registrado. Ese periodo ya venció: este pago no reactiva un local suspendido." : "Cobro registrado." };
}

export async function planAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const client = await requireSirvoAdmin();
  const parsed = z.object({ subscription: z.uuid(), plan: z.uuid() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Selecciona un plan válido." };
  const { error } = await client.rpc("sirvo_change_plan", { p_subscription_id: parsed.data.subscription, p_plan_id: parsed.data.plan });
  if (error?.message === "invalid_state") return { error: "Ese plan no está activo o la suscripción no tiene fecha de vencimiento." };
  if (error) return { error: `No se cambió el plan. ${getErrorMessage(dbErrorCode(error))}` };
  revalidatePath("/sirvo"); return { success: "Cambio de plan registrado." };
}