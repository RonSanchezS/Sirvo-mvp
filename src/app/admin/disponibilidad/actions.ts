"use server";

import { revalidatePath } from "next/cache";

import { requireRoles } from "@/lib/auth/staff";
import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AvailabilityState = { error: string | null };

// RLS decide: si el usuario no es manager, la actualización no toca ninguna fila y se informa "forbidden".
export async function setAvailabilityAction(_: AvailabilityState, form: FormData): Promise<AvailabilityState> {
  const client = await createServerSupabaseClient();
  // Además de RLS: clave temporal cambiada y términos aceptados, igual que las páginas.
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const available = form.get("available") === "true";
  const { data: rows, error } = await client.from("dishes").update({ available }).eq("id", String(form.get("id") ?? "")).select("id");
  if (error || !rows?.length) return { error: getErrorMessage(error ? dbErrorCode(error) : "forbidden") };
  revalidatePath("/admin/disponibilidad");
  revalidatePath("/admin/catalogo");
  return { error: null };
}
