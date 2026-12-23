"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { getErrorMessage } from "@/lib/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createSignInSupabaseClient } from "@/lib/supabase/server";

const schema = z.object({ email: z.email(), password: z.string().min(1) });

export type LoginState = { error: string | null };

// CA-05: el dueño entra con correo y clave por el servidor, con la IP reenviada (D5).
export async function loginOwner(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  const failure = { error: "Correo o contraseña incorrectos." };
  if (!parsed.success) return failure;

  const supabase = await createSignInSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error && error.code !== "invalid_credentials")
    return { error: error.status === 429 ? "Demasiados intentos. Espera unos minutos y vuelve a probar." : getErrorMessage("unknown") };
  if (error || !data.user) return failure;

  // El administrador interno usa la misma autenticación, pero llega a su backoffice.
  const { data: sirvoAdmin, error: adminError } = await createAdminSupabaseClient()
    .from("sirvo_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  if (!adminError && sirvoAdmin) redirect("/sirvo");

  // El acceso al panel del restaurante sigue limitado al dueño activo.
  const { data: owner, error: ownerError } = await createAdminSupabaseClient()
    .from("staff")
    .select("id, staff_roles!inner(role)")
    .eq("auth_user_id", data.user.id)
    .eq("login_kind", "email")
    .eq("active", true)
    .eq("staff_roles.role", "dueno")
    .maybeSingle();
  if (!owner) {
    await supabase.auth.signOut();
    return ownerError ? { error: getErrorMessage("unknown") } : failure;
  }

  redirect("/admin");
}
