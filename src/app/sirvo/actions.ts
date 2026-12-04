"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createTenant } from "@/lib/sirvo/create-tenant";
import { requireSirvoAdmin } from "@/lib/sirvo/admin";

export type ActionState = { error?: string; success?: string; email?: string; password?: string };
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
    const errors = { invalid: "Revisa los datos del formulario.", auth: "No se pudo crear el acceso del dueño.",
      creation: "No se pudo crear el cliente. El acceso temporal fue eliminado.",
      reconciliation: "No se pudo confirmar el alta. Contacta a soporte antes de reintentar." };
    return { error: errors[result.error] };
  }
  revalidatePath("/sirvo");
  return { success: "Cliente creado. Guarda estos datos ahora: la contraseña no volverá a mostrarse.", email: result.email, password: result.password };
}

export async function paymentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const client = await requireSirvoAdmin();
  const schema = z.object({ subscription: z.uuid(), amount: z.string().regex(/^\d{1,9}(?:[,.]\d{1,2})?$/),
    method: z.enum(["qr", "transferencia"]), reference: z.string().max(200), start: z.iso.date(), end: z.iso.date() });
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success || parsed.data.end <= parsed.data.start) return { error: "Revisa el monto, el método y las fechas del cobro." };
  const v = parsed.data; const [whole, fractional = ""] = v.amount.replace(",", ".").split(".");
  const amount = Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
  if (amount <= 0) return { error: "El monto debe ser mayor que cero." };
  const { error } = await client.rpc("sirvo_register_subscription_payment", { p_subscription_id: v.subscription,
    p_amount_cents: amount, p_method: v.method, p_reference: v.reference, p_period_start: v.start, p_period_end: v.end });
  if (error) return { error: "No se pudo registrar el cobro. Comprueba su estado antes de reintentar." };
  revalidatePath("/sirvo"); return { success: "Cobro registrado." };
}

export async function planAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const client = await requireSirvoAdmin();
  const parsed = z.object({ subscription: z.uuid(), plan: z.uuid() }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Selecciona un plan válido." };
  const { error } = await client.rpc("sirvo_change_plan", { p_subscription_id: parsed.data.subscription, p_plan_id: parsed.data.plan });
  if (error) return { error: "No se pudo cambiar el plan." };
  revalidatePath("/sirvo"); return { success: "Cambio de plan registrado." };
}