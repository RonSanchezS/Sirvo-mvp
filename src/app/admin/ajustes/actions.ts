"use server";

import { randomUUID } from "node:crypto";


import { requireRoles } from "@/lib/auth/staff";
import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { parseLocalSettings, parseLocation, QR_EXTENSIONS, validateQrFile } from "@/lib/local-settings";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type SettingsState = { error: string | null; done?: boolean };

export async function saveLocalSettings(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const client = await createServerSupabaseClient();
  // Además de RLS: clave temporal cambiada y términos aceptados, igual que las páginas.
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");

  const parsed = parseLocalSettings(form);
  if (!parsed.ok) return { error: parsed.error };
  const location = parseLocation(form.get("location"));
  if (!location.ok) return { error: location.error };
  const file = form.get("qr");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    const fileError = validateQrFile(file);
    if (fileError) return { error: fileError };
  }

  // RLS: solo un manager ve el local en la vista; cualquier otro rol termina en "forbidden".
  const { data: local, error: readError } = await client.from("local_manager_settings_v").select("id, qr_payment_image_path").limit(1).maybeSingle();
  if (!local) return { error: getErrorMessage(readError ? dbErrorCode(readError) : "forbidden") };

  const patch: Record<string, unknown> = { ...parsed.value, ...location.value };
  let uploaded: string | null = null;
  if (hasFile) {
    uploaded = `${local.id}/qr-${randomUUID()}.${QR_EXTENSIONS[file.type]}`;
    const { error } = await client.storage.from("local-assets").upload(uploaded, file, { contentType: file.type });
    if (error) return { error: `No se subió la imagen del QR: ${error.message.includes("row-level") ? "tu cuenta no puede escribir en este local" : "falló el almacenamiento, intenta de nuevo"}.` };
    patch.qr_payment_image_path = uploaded;
  }

  const { data: rows, error } = await client.from("locals").update(patch).eq("id", local.id).select("id");
  if (error || !rows?.length) {
    if (uploaded) await client.storage.from("local-assets").remove([uploaded]);
    return { error: getErrorMessage(error ? dbErrorCode(error) : "forbidden") };
  }
  if (uploaded && local.qr_payment_image_path) await client.storage.from("local-assets").remove([local.qr_payment_image_path]);
  return { error: null, done: true };
}
