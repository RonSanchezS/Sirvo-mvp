import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import type { StaffRole } from "./roles";
import { requireAcceptedTerms } from "./terms";

/** Roles del usuario con sesión, o `null` si no es personal activo. */
export async function getStaffRoles(): Promise<StaffRole[] | null> {
  await connection(); // siempre dinámico: nunca se prerenderiza
  const { data } = await (await createServerSupabaseClient()).auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return null;

  const { data: staff, error } = await createAdminSupabaseClient()
    .from("staff")
    .select("must_change_password, pin_must_change, login_kind, staff_roles(role)")
    .eq("auth_user_id", userId)
    .eq("active", true)
    .maybeSingle();
  // Una caída de la base no es "no eres personal": sin esto, en pleno servicio mandaba a ingresar otra vez.
  if (error) throw new Error(`staff read failed: ${error.code || error.message}`);

  const roles = staff ? staff.staff_roles.map((r: { role: StaffRole }) => r.role) : null;
  // RN-02: la aceptación de términos del dueño precede al cambio de clave.
  if (roles?.includes("dueno")) await requireAcceptedTerms(userId);
  if (staff?.must_change_password) redirect("/admin/cambiar-clave");
  // El PIN temporal solo sirve para elegir el propio: ninguna superficie del personal se abre antes.
  if (staff?.login_kind === "pin" && staff.pin_must_change) redirect("/ingresar/cambiar-pin");

  return roles;
}

/** Protege una superficie: sin el rol, vuelve al ingreso. Devuelve los roles. */
export async function requireRoles(allowed: StaffRole[], loginPath = "/ingresar"): Promise<StaffRole[]> {
  const roles = await getStaffRoles();
  if (!roles?.some((role) => allowed.includes(role))) redirect(loginPath);
  return roles;
}
