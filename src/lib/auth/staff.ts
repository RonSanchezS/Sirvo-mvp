import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import type { StaffRole } from "./roles";

/** Roles del usuario con sesión, o `null` si no es personal activo. */
export async function getStaffRoles(): Promise<StaffRole[] | null> {
  await connection(); // siempre dinámico: nunca se prerenderiza
  const { data } = await (await createServerSupabaseClient()).auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) return null;

  const { data: staff } = await createAdminSupabaseClient()
    .from("staff")
    .select("must_change_password, staff_roles(role)")
    .eq("auth_user_id", userId)
    .eq("active", true)
    .maybeSingle();

  if (staff?.must_change_password) redirect("/admin/cambiar-clave");

  return staff ? staff.staff_roles.map((r: { role: StaffRole }) => r.role) : null;
}

/** Protege una superficie: sin el rol, vuelve al ingreso. Devuelve los roles. */
export async function requireRoles(allowed: StaffRole[], loginPath = "/ingresar"): Promise<StaffRole[]> {
  const roles = await getStaffRoles();
  if (!roles?.some((role) => allowed.includes(role))) redirect(loginPath);
  return roles;
}
