"use server";

import { revalidatePath } from "next/cache";

import { requireRoles } from "@/lib/auth/staff";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createStaff, deactivateStaff, resetStaffPin, type StaffDeps } from "@/lib/staff-management";

export type StaffState = { error: string | null; pin?: string; name?: string; phone?: string; done?: boolean };

// RPC con la sesión del manager (RLS y auditoría); Auth con la clave de servicio.
async function context() {
  const client = await createServerSupabaseClient();
  // Además de RLS: clave temporal cambiada y términos aceptados, igual que las páginas.
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const deps: StaffDeps = {
    rpc: (name, args) => client.rpc(name, args) as never,
    auth: createAdminSupabaseClient().auth.admin as never,
  };
  return { client, deps };
}

export async function createStaffAction(_prev: StaffState, form: FormData): Promise<StaffState> {
  const { client, deps } = await context();
  // Solo un manager ve su local en la vista; otro rol termina sin local.
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return { error: "No tienes permiso para realizar esta acción." };
  const result = await createStaff(deps, local.id, {
    name: form.get("name"), phone: form.get("phone"), roles: form.getAll("roles"),
  }).catch((e: unknown) => {
    console.error("createStaffAction: excepción inesperada", e instanceof Error ? e.name : typeof e);
    return { ok: false as const, error: "No se creó la cuenta: falló el servidor. Intenta de nuevo en un momento." };
  });
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/personal");
  return { error: null, pin: result.pin, name: String(form.get("name")).trim(), phone: String(form.get("phone")), done: true };
}

export async function resetPinAction(_prev: StaffState, form: FormData): Promise<StaffState> {
  const { deps } = await context();
  const result = await resetStaffPin(deps, String(form.get("id")));
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/personal");
  return { error: null, pin: result.pin, done: true };
}

export async function deactivateAction(_prev: StaffState, form: FormData): Promise<StaffState> {
  const { deps } = await context();
  const result = await deactivateStaff(deps, String(form.get("id")));
  revalidatePath("/admin/personal"); // también si falla: la persona pudo quedar inactiva sin el bloqueo en Auth
  if (!result.ok) return { error: result.error };
  return { error: null, done: true };
}
