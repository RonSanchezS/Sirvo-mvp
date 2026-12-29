"use server";

import { after } from "next/server";
import { z } from "zod";

import { getErrorMessage } from "@/lib/errors";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export type RecoveryState = { error: string | null; done?: boolean };

export async function requestRecovery(_prev: RecoveryState, data: FormData): Promise<RecoveryState> {
  const email = z.email().max(254).safeParse(data.get("email"));
  if (!email.success) return { error: "Escribe un correo válido." };
  // Misma respuesta y mismo tiempo exista o no la cuenta: no revela quién es cliente.
  after(async () => {
    const { error } = await createAdminSupabaseClient().auth.resetPasswordForEmail(email.data);
    if (error) console.error(`[recuperar] ${error.code ?? error.status ?? "sin respuesta"}`);
  });
  return { error: null, done: true };
}

export async function setNewPassword(_prev: RecoveryState, data: FormData): Promise<RecoveryState> {
  const parsed = z.object({ token_hash: z.string().min(1).max(200), password: z.string().min(12).max(128), confirm: z.string() })
    .safeParse(Object.fromEntries(data));
  if (!parsed.success) return { error: "Usa entre 12 y 128 caracteres." };
  const { token_hash, password, confirm } = parsed.data;
  if (password !== confirm) return { error: "Las contraseñas no coinciden. Escríbela igual en ambos campos." };

  // El enlace sirve una sola vez. Se gasta aquí y no al abrir la página: los antivirus de correo visitan los enlaces.
  const session = createAdminSupabaseClient();
  const { data: verified, error } = await session.auth.verifyOtp({ type: "recovery", token_hash });
  if (error?.code === "otp_expired") return { error: "Este enlace venció o ya se usó. Pide uno nuevo." };
  if (error || !verified.user) return { error: getErrorMessage("unknown") };

  // Otro cliente: el anterior ya actúa como el dueño y no con la clave administrativa.
  const admin = createAdminSupabaseClient();
  const id = verified.user.id;
  const { error: updateError } = await admin.auth.admin.updateUserById(id, { password, user_metadata: { must_change_password: false } });
  if (updateError) return { error: updateError.code === "weak_password"
    ? "Esa contraseña es fácil de adivinar. Pide otro enlace y elige una distinta."
    : "No se cambió la contraseña. Pide otro enlace e inténtalo de nuevo." };
  // Ya eligió una propia: la temporal deja de existir. Si falla, el panel solo le pedirá cambiarla otra vez.
  const { error: flagError } = await admin.from("staff").update({ must_change_password: false }).eq("auth_user_id", id).eq("login_kind", "email");
  if (flagError) console.error(`[recuperar] must_change_password: ${flagError.code}`);
  // Quien tuviera la clave anterior queda fuera de todos sus dispositivos.
  const { error: signOutError } = await session.auth.signOut({ scope: "global" });
  if (signOutError) console.error(`[recuperar] signOut: ${signOutError.code ?? signOutError.status}`);
  return { error: null, done: true };
}
