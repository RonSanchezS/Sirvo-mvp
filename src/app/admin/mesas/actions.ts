"use server";

import { revalidatePath } from "next/cache";

import { requireRoles } from "@/lib/auth/staff";
import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { parseTableRange } from "@/lib/tables";

export type MesasState = { error: string | null; done?: string };

// Todo con la sesión del manager: RLS y las RPC deciden; aquí solo se traduce el error.
async function context() {
  const client = await createServerSupabaseClient();
  // Además de RLS: clave temporal cambiada y términos aceptados, igual que las páginas.
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  return { client, localId: local?.id ?? null };
}

type DbError = { code?: string; message: string } | null;
function fail(error: NonNullable<DbError>): MesasState {
  if (error.code === "23505") return { error: "Ya existe una zona con ese nombre o una mesa con ese número." };
  if (error.code === "23503") return { error: "No se puede eliminar: tiene mesas o historial asociado." };
  return { error: getErrorMessage(dbErrorCode(error)) };
}
const ok = (done: string): MesasState => { revalidatePath("/admin/mesas"); return { error: null, done }; };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const forbidden = (): MesasState => ({ error: getErrorMessage("forbidden") });

export async function createZoneAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const name = text(form, "name");
  if (!name || name.length > 80) return { error: "Escribe un nombre de zona (máximo 80 caracteres)." };
  const { error } = await client.from("zones").insert({ local_id: localId, name });
  return error ? fail(error) : ok("Zona creada.");
}

export async function renameZoneAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const name = text(form, "name");
  if (!name || name.length > 80) return { error: "Escribe un nombre de zona (máximo 80 caracteres)." };
  const { error } = await client.from("zones").update({ name }).eq("id", text(form, "id")).eq("local_id", localId);
  return error ? fail(error) : ok("Zona actualizada.");
}

export async function deleteZoneAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const { error } = await client.from("zones").delete().eq("id", text(form, "id")).eq("local_id", localId);
  return error ? fail(error) : ok("Zona eliminada.");
}

export async function bulkCreateAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const range = parseTableRange(form.get("from"), form.get("to"));
  if (!range.ok) return { error: range.error };
  const overwrite = form.get("overwrite") === "on";
  const { data, error } = await client.rpc("tables_bulk_create", {
    p_local: localId, p_zone: (text(form, "zone") || null) as never, p_from: range.value.from, p_to: range.value.to,
    ...(overwrite && { p_overwrite: true }),
  });
  if (error) return fail(error);
  const r = data as { created: number[]; skipped: number[]; updated?: number[] };
  return ok(`Mesas creadas: ${r.created.length}.${r.updated?.length ? ` Sobrescritas: ${r.updated.join(", ")}.` : ""}${r.skipped.length ? ` Ya existían y no se tocaron: ${r.skipped.join(", ")}.` : ""}`);
}

export async function updateTableAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const { error } = await client.from("tables")
    .update({ zone_id: text(form, "zone") || null, active: form.get("active") === "on" })
    .eq("id", text(form, "id")).eq("local_id", localId);
  // La base lo impide con la mesa ocupada: saldría del salón con la cuenta abierta.
  if (error?.message === "invalid_state") return { error: "La mesa tiene clientes ahora. Desactívala cuando quede libre." };
  return error ? fail(error) : ok("Mesa actualizada.");
}

export async function deleteTableAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client, localId } = await context();
  if (!localId) return forbidden();
  const { error } = await client.from("tables").delete().eq("id", text(form, "id")).eq("local_id", localId);
  return error ? fail(error) : ok("Mesa eliminada.");
}

export async function rotateTokenAction(_: MesasState, form: FormData): Promise<MesasState> {
  const { client } = await context();
  const { error } = await client.rpc("table_rotate_token", { p_table: text(form, "id"), p_kind: text(form, "kind") });
  // La base lo impide con la mesa ocupada: el código impreso dejaría a los clientes sin poder pedir.
  if (error?.message === "invalid_state") return { error: "La mesa tiene clientes ahora. Rota el código cuando quede libre." };
  return error ? fail(error) : ok("Credencial rotada. La anterior ya no sirve.");
}
