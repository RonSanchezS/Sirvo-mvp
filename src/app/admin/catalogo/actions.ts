"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import {
  DISH_IMAGE_EXTENSIONS, parseName, parsePortions, parsePosition, parsePriceCents, parseQuota, validateDishImage,
} from "@/lib/catalog";
import { requireRoles } from "@/lib/auth/staff";
import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type CatalogState = { error: string | null; done?: string };

type DbError = { code?: string; message: string };
type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const isErr = (v: unknown): v is CatalogState => typeof v === "object" && v !== null && "error" in v;
const val = <T,>(r: Parsed<T>): T | CatalogState => (r.ok ? r.value : { error: r.error });

function fail(error: DbError, intent: string): CatalogState {
  if (error.code === "23505") return { error: "Ya existe un elemento con ese nombre." };
  if (error.code === "23503" && intent === "cat_delete")
    return { error: "No se puede eliminar: la categoría tiene platos. Muévelos o elimínalos primero, o desmárcala como visible." };
  if (error.code === "23503") return { error: "No se puede eliminar: tiene pedidos o carritos asociados. Desactívalo." };
  if (error.code === "23514") return { error: "Revisa los valores: los precios no pueden ser negativos y el cupo debe ser mayor que 0." };
  if (error.code === "P0001" && error.message === "invalid_state" && intent === "portion_delete")
    return { error: "Un plato debe conservar al menos una porción." };
  return { error: getErrorMessage(dbErrorCode(error)) };
}

// Una sola acción con intención: todo corre con la sesión del manager; RLS y las RPC deciden.
export async function catalogAction(_: CatalogState, form: FormData): Promise<CatalogState> {
  const client = await createServerSupabaseClient();
  // Además de RLS: clave temporal cambiada y términos aceptados, igual que las páginas.
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return { error: getErrorMessage("forbidden") };
  const lid = local.id as string;
  const intent = text(form, "intent");
  const id = text(form, "id");
  const done = (msg: string): CatalogState => {
    revalidatePath("/admin/catalogo");
    revalidatePath("/admin/disponibilidad");
    return { error: null, done: msg };
  };
  const res = (error: DbError | null, msg: string) => (error ? fail(error, intent) : done(msg));

  const upload = async (): Promise<string | CatalogState | null> => {
    const file = form.get("image");
    if (!(file instanceof File) || file.size === 0) return null;
    const bad = validateDishImage(file);
    if (bad) return { error: bad };
    const path = `${lid}/${randomUUID()}.${DISH_IMAGE_EXTENSIONS[file.type]}`;
    const { error } = await client.storage.from("dish-images").upload(path, file, { contentType: file.type });
    return error ? { error: `No se subió la foto: ${error.message.includes("row-level") ? "tu cuenta no puede escribir en este local" : "falló el almacenamiento, intenta de nuevo"}.` } : path;
  };
  const removeImage = async (path: string | null | undefined) => {
    if (path) await client.storage.from("dish-images").remove([path]);
  };

  switch (intent) {
    case "cat_create": {
      const name = val(parseName(form.get("name"), "nombre de categoría")); if (isErr(name)) return name;
      const { data: last } = await client.from("categories").select("position").eq("local_id", lid)
        .order("position", { ascending: false }).limit(1).maybeSingle();
      return res((await client.from("categories").insert({ local_id: lid, name, position: (last?.position ?? -1) + 1, active: true })).error, "Categoría creada.");
    }
    case "cat_update": {
      const name = val(parseName(form.get("name"), "nombre de categoría")); if (isErr(name)) return name;
      const position = val(parsePosition(form.get("position"))); if (isErr(position)) return position;
      return res((await client.from("categories").update({ name, position, active: form.get("active") === "on" })
        .eq("id", id).eq("local_id", lid)).error, "Categoría guardada.");
    }
    case "cat_delete":
      return res((await client.from("categories").delete().eq("id", id).eq("local_id", lid)).error, "Categoría eliminada.");

    case "dish_create": {
      const name = val(parseName(form.get("name"), "nombre de plato")); if (isErr(name)) return name;
      const quota = val(parseQuota(form.get("daily_quota"))); if (isErr(quota)) return quota;
      const portions = val(parsePortions(form)); if (isErr(portions)) return portions;
      const path = await upload(); if (isErr(path)) return path;
      const { data: dishId, error } = await client.rpc("dish_create", {
        p_local: lid, p_category: text(form, "category_id"), p_name: name, p_description: text(form, "description"),
        p_daily_quota: quota as never, p_portions: portions as never,
      });
      if (error) { await removeImage(path); return fail(error, intent); }
      if (path) {
        const { error: e2 } = await client.from("dishes").update({ image_path: path }).eq("id", dishId as string).eq("local_id", lid);
        if (e2) { await removeImage(path); return fail(e2, intent); }
      }
      return done("Plato creado.");
    }
    case "dish_update": {
      const name = val(parseName(form.get("name"), "nombre de plato")); if (isErr(name)) return name;
      const quota = val(parseQuota(form.get("daily_quota"))); if (isErr(quota)) return quota;
      const position = val(parsePosition(form.get("position"))); if (isErr(position)) return position;
      const path = await upload(); if (isErr(path)) return path;
      const patch: Record<string, unknown> = {
        name, description: text(form, "description") || null, daily_quota: quota, position,
        active: form.get("active") === "on", category_id: text(form, "category_id"),
      };
      if (path) patch.image_path = path;
      const { data: old } = await client.from("dishes").select("image_path").eq("id", id).eq("local_id", lid).maybeSingle();
      const { data: rows, error } = await client.from("dishes").update(patch).eq("id", id).eq("local_id", lid).select("id");
      if (error || !rows?.length) {
        await removeImage(path);
        return error ? fail(error, intent) : { error: getErrorMessage("forbidden") };
      }
      if (path) await removeImage(old?.image_path);
      return done("Plato guardado.");
    }
    case "dish_delete": {
      const { data: old } = await client.from("dishes").select("image_path").eq("id", id).eq("local_id", lid).maybeSingle();
      const { error } = await client.rpc("dish_delete", { p_dish: id });
      if (!error) await removeImage(old?.image_path);
      return res(error, "Plato eliminado.");
    }

    case "portion_add": case "portion_update": {
      const name = val(parseName(form.get("name"), "nombre de porción")); if (isErr(name)) return name;
      const price = val(parsePriceCents(form.get("price"))); if (isErr(price)) return price;
      if (intent === "portion_add") {
        const { data: last } = await client.from("dish_portions").select("position").eq("dish_id", id)
          .order("position", { ascending: false }).limit(1).maybeSingle();
        return res((await client.from("dish_portions").insert({
          local_id: lid, dish_id: id, name, price_cents: price, position: (last?.position ?? -1) + 1,
        })).error, "Porción agregada.");
      }
      const position = val(parsePosition(form.get("position"))); if (isErr(position)) return position;
      return res((await client.from("dish_portions").update({ name, price_cents: price, position })
        .eq("id", id).eq("local_id", lid)).error, "Porción guardada.");
    }
    case "portion_delete":
      return res((await client.from("dish_portions").delete().eq("id", id).eq("local_id", lid)).error, "Porción eliminada.");

    case "extra_add": case "extra_update": {
      const name = val(parseName(form.get("name"), "nombre de extra")); if (isErr(name)) return name;
      const price = val(parsePriceCents(form.get("price"))); if (isErr(price)) return price;
      const q = intent === "extra_add"
        ? client.from("dish_extras").insert({ local_id: lid, dish_id: id, name, price_cents: price })
        : client.from("dish_extras").update({ name, price_cents: price }).eq("id", id).eq("local_id", lid);
      return res((await q).error, "Extra guardado.");
    }
    case "extra_delete":
      return res((await client.from("dish_extras").delete().eq("id", id).eq("local_id", lid)).error, "Extra eliminado.");

    case "ingredient_add": {
      const name = val(parseName(form.get("name"), "nombre de ingrediente")); if (isErr(name)) return name;
      return res((await client.from("dish_ingredients").insert({ local_id: lid, dish_id: id, name })).error, "Ingrediente agregado.");
    }
    case "ingredient_delete":
      return res((await client.from("dish_ingredients").delete().eq("id", id).eq("local_id", lid)).error, "Ingrediente eliminado.");

    case "allergens_set":
      return res((await client.rpc("dish_set_allergens", { p_dish: id, p_codes: form.getAll("allergen").map(String) })).error, "Alérgenos guardados.");
    default:
      return { error: getErrorMessage("unknown") };
  }
}
