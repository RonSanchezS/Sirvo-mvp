import { randomInt, randomUUID } from "node:crypto";
import { z } from "zod";

import { getErrorMessage } from "./errors";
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
  return getErrorMessage(error.code === "P0001" ? error.message : "unknown");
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

  const created = await deps.rpc("staff_create", { p_id: id, p_local: localId, p_name: name, p_phone: phone, p_roles: roles });
  if (created.error) return { ok: false, error: rpcMessage(created.error) };

  const discard = () => deps.rpc("staff_discard", { p_id: id });
  const fail = { ok: false as const, error: "No se pudo crear la cuenta. Intenta de nuevo." };

  const { data, error } = await deps.auth.createUser({
    email: staffEmail(id), password: derivePassword(id, pin), email_confirm: true,
  });
  if (error || !data.user) {
    await discard();
    return fail;
  }
  const linked = await deps.rpc("staff_link_auth", { p_id: id, p_auth_user_id: data.user.id });
  if (linked.error) {
    await deps.auth.deleteUser(data.user.id);
    await discard();
    return fail;
  }
  return { ok: true, pin };
}

/** RN-05: la base autoriza, audita y desbloquea; luego Auth recibe la clave temporal. */
export async function resetStaffPin(
  deps: StaffDeps, staffId: string, newPin: () => string = temporaryPin,
): Promise<StaffResult<{ pin: string }>> {
  const pin = newPin();
  const { data, error } = await deps.rpc("staff_reset_pin", { p_id: staffId });
  if (error) return { ok: false, error: rpcMessage(error) };
  const { error: authError } = await deps.auth.updateUserById(data as string, { password: derivePassword(staffId, pin) });
  if (authError) return { ok: false, error: "No se pudo aplicar el PIN temporal. Intenta de nuevo." };
  return { ok: true, pin };
}

/** RN-06: active=false en la base y ban en Auth. */
export async function deactivateStaff(deps: StaffDeps, staffId: string): Promise<StaffResult> {
  const { data, error } = await deps.rpc("staff_deactivate", { p_id: staffId });
  if (error) return { ok: false, error: rpcMessage(error) };
  const { error: authError } = await deps.auth.updateUserById(data as string, { ban_duration: BAN_DURATION });
  if (authError) return { ok: false, error: "La persona quedó inactiva, pero falta bloquear su acceso. Intenta de nuevo." };
  return { ok: true };
}
