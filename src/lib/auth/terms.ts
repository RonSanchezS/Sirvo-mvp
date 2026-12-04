import "server-only";

import { redirect } from "next/navigation";

import { TERMS_VERSION } from "@/lib/terms";

import { createServerSupabaseClient } from "../supabase/server";

/** ¿El usuario con sesión aceptó la versión vigente? (RLS: solo ve sus propias filas.) */
export async function hasAcceptedCurrentTerms(userId: string): Promise<boolean> {
  const { data } = await (await createServerSupabaseClient())
    .from("terms_acceptances").select("id").eq("user_id", userId).eq("version", TERMS_VERSION).maybeSingle();
  return Boolean(data);
}

export async function requireAcceptedTerms(userId: string): Promise<void> {
  if (!(await hasAcceptedCurrentTerms(userId))) redirect("/admin/terminos");
}
