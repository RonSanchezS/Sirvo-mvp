import { Suspense } from "react";
import { connection } from "next/server";

import { MAX_PORTIONS, availabilityLabel } from "@/lib/catalog";
import { requireRoles } from "@/lib/auth/staff";
import { formatBs } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { CatalogForm } from "./form";

const inp = "min-h-12 rounded-md border bg-transparent px-2";
const money = (cents: number | string) => formatBs(Number(cents));
const bs = (cents: number | string) => (Number(cents) / 100).toFixed(2).replace(".", ",");

type Cat = { id: string; name: string; position: number; active: boolean };
type Dish = {
  id: string; category_id: string; name: string; description: string | null; image_path: string | null;
  available: boolean; daily_quota: number | null; position: number; active: boolean;
  dish_portions: { id: string; name: string; price_cents: number | string; position: number }[];
  dish_extras: { id: string; name: string; price_cents: number | string }[];
  dish_ingredients: { id: string; name: string }[];
  dish_allergens: { allergen_code: string }[];
};

function CategorySelect({ cats, value }: { cats: Cat[]; value?: string }) {
  return <select name="category_id" defaultValue={value} aria-label="Categoría" required className={inp}>
    {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
  </select>;
}

function DishCard({ d, cats, allergens, imageUrl }: {
  d: Dish; cats: Cat[]; allergens: { code: string; name: string }[]; imageUrl: string | null;
}) {
  const portions = [...d.dish_portions].sort((a, b) => a.position - b.position);
  const has = new Set(d.dish_allergens.map((a) => a.allergen_code));
  return <li className="rounded-lg border p-3" data-testid={`plato-${d.name}`}>
    <details>
      <summary className="cursor-pointer font-medium">
        {d.name} · {portions.map((p) => `${p.name} ${money(p.price_cents)}`).join(" / ")} · {availabilityLabel(d.available)}{!d.active && " · Oculto"}
      </summary>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {imageUrl && <img src={imageUrl} alt={`Foto de ${d.name}`} className="mt-2 h-24 w-24 rounded-md object-cover" />}

      <CatalogForm intent="dish_update" id={d.id} submit="Guardar plato">
        <input name="name" defaultValue={d.name} required maxLength={80} aria-label={`Nombre del plato ${d.name}`} className={inp} />
        <input name="description" defaultValue={d.description ?? ""} aria-label={`Descripción de ${d.name}`} placeholder="Descripción" className={inp} />
        <CategorySelect cats={cats} value={d.category_id} />
        <input name="position" type="number" min={0} defaultValue={d.position} aria-label={`Orden de ${d.name}`} className={`${inp} w-20`} />
        <input name="daily_quota" type="number" min={1} defaultValue={d.daily_quota ?? ""} aria-label={`Cupo diario de ${d.name}`} placeholder="Sin cupo" className={`${inp} w-28`} />
        <label className="flex min-h-12 items-center gap-2"><input type="checkbox" name="active" defaultChecked={d.active} />Visible</label>
        <input type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label={`Imagen de ${d.name}`} />
      </CatalogForm>
      <CatalogForm intent="dish_delete" id={d.id} submit="Eliminar plato" confirmText={`¿Eliminar el plato ${d.name}?`} />

      <h4 className="mt-3 text-sm font-medium">Porciones</h4>
      {portions.map((p) => <div key={p.id} className="flex flex-wrap items-end gap-x-2"><CatalogForm intent="portion_update" id={p.id} submit="Guardar">
        <input name="name" defaultValue={p.name} required aria-label={`Porción ${p.name}`} className={inp} />
        <input name="price" defaultValue={bs(p.price_cents)} inputMode="decimal" required aria-label={`Precio de ${p.name} en Bs`} className={`${inp} w-24`} />
        <input name="position" type="number" min={0} defaultValue={p.position} aria-label={`Orden de ${p.name}`} className={`${inp} w-20`} />
      </CatalogForm>
      <CatalogForm intent="portion_delete" id={p.id} submit="Eliminar" confirmText={`¿Eliminar la porción ${p.name}?`} /></div>)}
      <CatalogForm intent="portion_add" id={d.id} submit="Agregar porción">
        <input name="name" required aria-label={`Nueva porción de ${d.name}`} placeholder="Nueva porción" className={inp} />
        <input name="price" inputMode="decimal" required aria-label={`Precio nueva porción de ${d.name}`} placeholder="Precio Bs" className={`${inp} w-24`} />
      </CatalogForm>

      <h4 className="mt-3 text-sm font-medium">Extras</h4>
      {d.dish_extras.map((x) => <div key={x.id} className="flex flex-wrap items-end gap-x-2"><CatalogForm intent="extra_update" id={x.id} submit="Guardar">
        <input name="name" defaultValue={x.name} required aria-label={`Extra ${x.name}`} className={inp} />
        <input name="price" defaultValue={bs(x.price_cents)} inputMode="decimal" required aria-label={`Precio de ${x.name} en Bs`} className={`${inp} w-24`} />
      </CatalogForm>
      <CatalogForm intent="extra_delete" id={x.id} submit="Eliminar" confirmText={`¿Eliminar el extra ${x.name}?`} /></div>)}
      <CatalogForm intent="extra_add" id={d.id} submit="Agregar extra">
        <input name="name" required aria-label={`Nuevo extra de ${d.name}`} placeholder="Nuevo extra" className={inp} />
        <input name="price" inputMode="decimal" required aria-label={`Precio nuevo extra de ${d.name}`} placeholder="Precio Bs" className={`${inp} w-24`} />
      </CatalogForm>

      <h4 className="mt-3 text-sm font-medium">Ingredientes que se pueden quitar</h4>
      <ul className="mt-1 flex flex-wrap gap-2">
        {d.dish_ingredients.map((i) => <li key={i.id} className="flex items-center gap-1 rounded-md border px-2">{i.name}
          <CatalogForm intent="ingredient_delete" id={i.id} submit="Quitar de la lista" className="flex" /></li>)}
      </ul>
      <CatalogForm intent="ingredient_add" id={d.id} submit="Agregar ingrediente">
        <input name="name" required aria-label={`Nuevo ingrediente de ${d.name}`} placeholder="Ingrediente" className={inp} />
      </CatalogForm>

      <h4 className="mt-3 text-sm font-medium">Alérgenos que contiene (informativo)</h4>
      <CatalogForm intent="allergens_set" id={d.id} submit="Guardar alérgenos">
        <div className="flex basis-full flex-wrap gap-x-4">
          {allergens.map((a) => <label key={a.code} className="flex min-h-12 items-center gap-2">
            <input type="checkbox" name="allergen" value={a.code} defaultChecked={has.has(a.code)} />{a.name}</label>)}
        </div>
      </CatalogForm>
    </details>
  </li>;
}

async function Catalogo() {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const [{ data: cats }, { data: dishes }, { data: allergens }] = await Promise.all([
    client.from("categories").select("id, name, position, active").eq("local_id", local.id).order("position"),
    client.from("dishes").select(
      "id, category_id, name, description, image_path, available, daily_quota, position, active, " +
      "dish_portions(id, name, price_cents, position), dish_extras(id, name, price_cents), dish_ingredients(id, name), dish_allergens(allergen_code)",
    ).eq("local_id", local.id).order("position"),
    client.from("allergens").select("code, name").order("name"),
  ]);
  const categories = (cats ?? []) as Cat[];
  const all = (dishes ?? []) as unknown as Dish[];
  const imageUrl = (p: string | null) => (p ? client.storage.from("dish-images").getPublicUrl(p).data.publicUrl : null);

  return <>
    <h2 className="mt-6 text-lg font-medium">Categorías</h2>
    <CatalogForm intent="cat_create" submit="Crear categoría">
      <input name="name" required maxLength={80} aria-label="Nueva categoría" placeholder="Nueva categoría" className={inp} />
    </CatalogForm>
    <ul className="mt-3 grid gap-2">
      {categories.map((c) => <li key={c.id} className="rounded-lg border p-3" data-testid={`categoria-${c.name}`}>
        <CatalogForm intent="cat_update" id={c.id} submit="Guardar">
          <input name="name" defaultValue={c.name} required maxLength={80} aria-label={`Nombre de la categoría ${c.name}`} className={inp} />
          <input name="position" type="number" min={0} defaultValue={c.position} aria-label={`Orden de la categoría ${c.name}`} className={`${inp} w-20`} />
          <label className="flex min-h-12 items-center gap-2"><input type="checkbox" name="active" defaultChecked={c.active} />Visible</label>
        </CatalogForm>
        <CatalogForm intent="cat_delete" id={c.id} submit="Eliminar categoría" confirmText={`¿Eliminar la categoría ${c.name}?`} />
      </li>)}
    </ul>

    <h2 className="mt-8 text-lg font-medium">Nuevo plato</h2>
    {categories.length === 0 ? <p className="mt-2 text-sm">Crea primero una categoría.</p> :
      <CatalogForm intent="dish_create" submit="Crear plato" className="mt-2 grid gap-2">
        <CategorySelect cats={categories} />
        <input name="name" required maxLength={80} aria-label="Nombre del plato" placeholder="Nombre del plato" className={inp} />
        <input name="description" aria-label="Descripción" placeholder="Descripción" className={inp} />
        <input name="daily_quota" type="number" min={1} aria-label="Cupo diario" placeholder="Cupo diario (vacío = sin cupo)" className={inp} />
        {Array.from({ length: MAX_PORTIONS }, (_, i) => <div key={i} className="flex gap-2">
          <input name={`portion_name_${i}`} aria-label={`Porción ${i + 1}`} placeholder={i === 0 ? "Porción (vacío = Única)" : "Otra porción"} className={`${inp} flex-1`} />
          <input name={`portion_price_${i}`} inputMode="decimal" aria-label={`Precio de la porción ${i + 1} en Bs`} placeholder="Precio Bs" className={`${inp} w-28`} />
        </div>)}
        <input type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label="Imagen del plato" />
      </CatalogForm>}

    <h2 className="mt-8 text-lg font-medium">Platos</h2>
    {categories.map((c) => <section key={c.id} className="mt-4">
      <h3 className="font-medium">{c.name}</h3>
      <ul className="mt-2 grid gap-3">
        {all.filter((d) => d.category_id === c.id).map((d) => <DishCard key={d.id} d={d} cats={categories} allergens={allergens ?? []} imageUrl={imageUrl(d.image_path)} />)}
      </ul>
    </section>)}
  </>;
}

export default function CatalogoPage() {
  return <main className="mx-auto w-full max-w-lg p-6">
    <h1 className="text-2xl font-semibold text-ink">Catálogo</h1>
    <Suspense><Catalogo /></Suspense>
  </main>;
}
