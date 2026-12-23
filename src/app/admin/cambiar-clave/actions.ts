"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getErrorMessage } from "@/lib/errors";
import { hasAcceptedCurrentTerms } from "@/lib/auth/terms";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type PasswordState = { error: string | null; done?: boolean };
export async function changePassword(_previous: PasswordState, data: FormData): Promise<PasswordState> {
  const parsed = z.object({ password: z.string().min(12).max(128), confirm: z.string() }).safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: "Usa entre 12 y 128 caracteres." };
  if (parsed.data.password !== parsed.data.confirm) return { error: "Las contraseñas no coinciden. Escríbela igual en ambos campos." };
  const client = await createServerSupabaseClient();
  const { data: claims, error: claimsError } = await client.auth.getClaims();
  const id = claims?.claims.sub;
  if (claimsError || !id) redirect("/admin/ingresar");
  if (!(await hasAcceptedCurrentTerms(id))) redirect("/admin/terminos");
  const admin = createAdminSupabaseClient();
  const { data: owner, error: lookupError } = await admin.from("staff")
    .select("id, must_change_password, staff_roles!inner(role)")
    .eq("auth_user_id", id).eq("active", true).eq("login_kind", "email")
    .eq("staff_roles.role", "dueno").maybeSingle();
  if (lookupError || !owner) return { error: "No se puede cambiar la contraseña desde esta página." };
  if (!owner.must_change_password) return { error: null, done: true }; // reenvío tras un cambio ya hecho
  const { error: updateError } = await client.auth.updateUser({ password: parsed.data.password });
  if (updateError) return { error: updateError.code === "same_password" ? "Usa una contraseña distinta de la temporal."
    : updateError.code === "weak_password" ? "Esa contraseña es fácil de adivinar. Elige otra."
    : `No se cambió la contraseña. ${getErrorMessage("unknown")}` };
  const { error: metadataError } = await admin.auth.admin.updateUserById(id, { user_metadata: { must_change_password: false } });
  if (metadataError) return { error: "La contraseña cambió, pero falta completar el proceso. Inténtalo de nuevo." };
  const { error: flagError } = await admin.from("staff").update({ must_change_password: false }).eq("id", owner.id);
  if (flagError) return { error: "La contraseña cambió, pero falta completar el proceso. Inténtalo de nuevo." };
  revalidatePath("/admin", "layout");
  return { error: null, done: true };
}