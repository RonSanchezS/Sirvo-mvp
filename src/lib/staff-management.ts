import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";

import { dbErrorCode, getErrorMessage } from "./errors";
import { derivePassword, staffEmail, validatePin } from "./pin";

export const ASSIGNABLE_ROLES = ["encargado", "cajero", "mesero", "cocina"] as const;
export const ROLE_LABELS: Record<string, string> = {
  dueno: "Dueño", encargado: "Encargado", cajero: "Cajero", mesero: "Mesero", cocina: "Cocina",
};
// Aproximadamente 100 años: Supabase Auth no tiene un "ban indefinido".
export const BAN_DURATION = "876000h";

export const createStaffSchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre.").max(120),
  phone: z.string().regex(/^\d{8}$/, "El celular debe tener 8 dígitos."),
  roles: z.array(z.enum(ASSIGNABLE_ROLES)).min(1, "Elige al menos un rol."),
});

type RpcError = { code?: string; message: string } | null;
export type StaffDeps = {
  rpc: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: RpcError }>;
  auth: {
    createUser(a: { email: string; password: string; email_confirm: boolean }): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
    updateUserById(id: string, a: { password?: string; ban_duration?: string }): Promise<{ error: unknown }>;
    deleteUser(id: string): Promise<{ error: unknown }>;
  };
};

export type StaffResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export function rpcMessage(error: NonNullable<RpcError>): string {
  if (error.code === "23505") return "Ya existe una persona con ese celular en este local.";
  if (error.code === "23514") return "El celular debe tener 8 dígitos.";
  return getErrorMessage(dbErrorCode(error as { code?: string; message: string }));
}

/** PIN temporal de 6 dígitos que supera validatePin. */
export function temporaryPin(): string {
  for (;;) {
    const pin = String(randomInt(1_000_000)).padStart(6, "0");
    if (validatePin(pin).ok) return pin;
  }
}

/** RN-04: fila provisional → Auth → vínculo; cualquier fallo deshace lo ya creado. */
export async function createStaff(
  deps: StaffDeps, localId: string, input: unknown, newId: () => string = randomUUID, newPin: () => string = temporaryPin,
): Promise<StaffResult<{ pin: string }>> {
  const parsed = createStaffSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { name, phone, roles } = parsed.data;
  const id = newId();
  const pin = newPin();
  const fail = { ok: false as const, error: "No se creó la cuenta: falló el servicio de acceso. Intenta de nuevo en un momento." };

  // Antes de crear nada: si falta STAFF_PIN_PEPPER no queda ninguna fila a medias.
  let password: string;
  try {
    password = derivePassword(id, pin);
  } catch (e) {
    console.error("staff_create: no se pudo derivar la clave", errorName(e));
    return { ok: false, error: "No se creó la cuenta: falta configurar el PIN del personal en el servidor. Avisa a Sirvo." };
  }

  const created = await deps.rpc("staff_create", { p_id: id, p_local: localId, p_name: name, p_phone: phone, p_roles: roles });
  if (created.error) return { ok: false, error: rpcMessage(created.error) };

  // Compensación a prueba de excepciones: nunca debe impedir devolver el error controlado.
  const attempt = async (step: string, run: () => PromiseLike<{ error: unknown }>) => {
    try {
      const { error } = await run();
      if (error) console.error(`staff_create: falló ${step}`, errorName(error));
    } catch (e) {
      console.error(`staff_create: falló ${step}`, errorName(e));
    }
  };
  const discard = () => attempt("staff_discard", () => deps.rpc("staff_discard", { p_id: id }));

  let authId: string | undefined;
  try {
    const { data, error } = await deps.auth.createUser({ email: staffEmail(id), password, email_confirm: true });
    if (error || !data.user) throw error ?? new Error("auth_no_user");
    authId = data.user.id;
    const linked = await deps.rpc("staff_link_auth", { p_id: id, p_auth_user_id: authId });
    if (linked.error) throw linked.error;
    return { ok: true, pin };
  } catch (e) {
    console.error("staff_create: falló el alta", errorName(e));
    if (authId) await attempt("deleteUser", () => deps.auth.deleteUser(authId!));
    await discard();
    return fail;
  }
}

// Solo el tipo/código del error: los mensajes podrían incluir datos sensibles.
function errorName(e: unknown): string {
  if (e && typeof e === "object") {
    const { name, code } = e as { name?: string; code?: string };
    return [name, code].filter(Boolean).join(":") || "error";
  }
  return typeof e;
}

/** RN-05: la base autoriza, audita y desbloquea; luego Auth recibe la clave temporal. */
export async function resetStaffPin(
  deps: StaffDeps, staffId: string, newPin: () => string = temporaryPin,
): Promise<StaffResult<{ pin: string }>> {
  const pin = newPin();
  const { data, error } = await deps.rpc("staff_reset_pin", { p_id: staffId });
  if (error) return { ok: false, error: rpcMessage(error) };
  const { error: authError } = await deps.auth.updateUserById(data as string, { password: derivePassword(staffId, pin) });
  if (authError) return { ok: false, error: "No se cambió el PIN: falló el servicio de acceso. Intenta de nuevo en un momento." };
  return { ok: true, pin };
}

/** RN-06: active=false en la base y ban en Auth. */
export async function deactivateStaff(deps: StaffDeps, staffId: string): Promise<StaffResult> {
  const { data, error } = await deps.rpc("staff_deactivate", { p_id: staffId });
  if (error) return { ok: false, error: rpcMessage(error) };
  const { error: authError } = await deps.auth.updateUserById(data as string, { ban_duration: BAN_DURATION });
  if (authError) return { ok: false, error: "La persona quedó inactiva, pero falló el bloqueo de su acceso. Toca «Bloquear acceso» para reintentar." };
  return { ok: true };
}
