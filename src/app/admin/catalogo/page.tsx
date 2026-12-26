import { Ban, ChevronDown, CircleCheck, EyeOff, ImageIcon, Pencil, Plus } from "lucide-react";
import { Fragment, Suspense, type ReactNode } from "react";
import { connection } from "next/server";

import { MAX_PORTIONS, availabilityLabel } from "@/lib/catalog";
import { requireRoles } from "@/lib/auth/staff";
import { formatBs } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell, AdminLoading } from "../shell";
import { card, columns, file, inp, kicker, pill, pillOn, pillWarn, summaryRow } from "../styles";
import { DishList } from "./dish-list";
import { CatalogForm } from "./form";

const CATEGORY_EXAMPLES = ["Entradas", "Sopas", "Platos principales", "Bebidas", "Postres"];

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

const loadError = <p role="alert" className="text-sm text-brand-strong">No se pudo cargar el catálogo completo. Recarga la página.</p>;

/** Columnas de la fila y de su cabecera (Stitch: Plato, Precio, Agotado, Acciones). */
const dishCells = "grid min-w-0 flex-1 gap-1.5 @xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_7rem] @xl:items-center @xl:gap-4";

/** Rótulo visible sobre un campo; el nombre accesible sigue siendo el aria-label del campo. */
function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return <label className={`grid gap-1 ${className ?? ""}`}><span aria-hidden className="text-[11px] font-semibold text-ink-muted">{label}</span>{children}</label>;
}

function Check({ name, defaultChecked, children, value }: { name: string; defaultChecked: boolean; children: ReactNode; value?: string }) {
  return <label className="flex min-h-12 items-center gap-2 text-sm text-ink">
    <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="size-4 accent-brand" />{children}</label>;
}

function CategorySelect({ cats, value }: { cats: Cat[]; value?: string }) {
  return <select name="category_id" defaultValue={value} aria-label="Categoría" required className={inp}>
    {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
  </select>;
}

function SubTitle({ children }: { children: ReactNode }) {
  return <h4 className={`mt-5 ${kicker}`}>{children}</h4>;
}

function DishRow({ d, category, cats, allergens, imageUrl }: {
  d: Dish; category: string; cats: Cat[]; allergens: { code: string; name: string }[]; imageUrl: string | null;
}) {
  const portions = [...d.dish_portions].sort((a, b) => a.position - b.position);
  const has = new Set(d.dish_allergens.map((a) => a.allergen_code));
  const Status = d.available ? CircleCheck : Ban;
  return <details className="group">
      <summary className={`${summaryRow} px-4 py-3 hover:bg-bg`}>
        {imageUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={imageUrl} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
          : <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-bg text-ink-muted"><ImageIcon aria-hidden className="size-5" /></span>}
        <span className={dishCells}>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink @xl:truncate">{d.name}</span>
            <span className={`${pill} mt-1 bg-bg text-ink-muted`}>{category}</span>
          </span>
          <span className="text-[13px] font-bold text-ink @xl:text-sm">{portions.map((p, i) => <Fragment key={p.id}>{i > 0 && " "}<span className="whitespace-nowrap">{p.name} {money(p.price_cents)}{i < portions.length - 1 && " /"}</span></Fragment>)}</span>
          <span className="flex flex-wrap gap-1">
            <span className={d.available ? pillOn : pillWarn}><Status aria-hidden className="size-3.5" />{availabilityLabel(d.available)}</span>
            {!d.active && <span className={`${pill} border border-border text-ink-muted`}><EyeOff aria-hidden className="size-3.5" />Oculto</span>}
          </span>
        </span>
        <span aria-hidden className="flex shrink-0 justify-end text-ink-muted @xl:w-12">
          <Pencil className="size-5 group-open:hidden" /><ChevronDown className="hidden size-5 rotate-180 group-open:block" />
        </span>
      </summary>

      <div className="border-t border-border bg-bg/50 px-4 pb-5">
        <SubTitle>Datos del plato</SubTitle>
        <CatalogForm intent="dish_update" id={d.id} submit="Guardar plato" className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
          <Field label="Nombre"><input name="name" defaultValue={d.name} required maxLength={80} aria-label={`Nombre del plato ${d.name}`} className={inp} /></Field>
          <Field label="Categoría"><CategorySelect cats={cats} value={d.category_id} /></Field>
          <Field label="Descripción" className="sm:col-span-2"><input name="description" defaultValue={d.description ?? ""} aria-label={`Descripción de ${d.name}`} placeholder="Descripción" className={inp} /></Field>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2">
            <Field label="Orden"><input name="position" type="number" min={0} defaultValue={d.position} aria-label={`Orden de ${d.name}`} className={`${inp} w-20`} /></Field>
            <Field label="Cupo diario"><input name="daily_quota" type="number" min={1} defaultValue={d.daily_quota ?? ""} aria-label={`Cupo diario de ${d.name}`} placeholder="Sin cupo" className={`${inp} w-28`} /></Field>
            <Check name="active" defaultChecked={d.active}>Visible</Check>
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {imageUrl && <img src={imageUrl} alt={`Foto de ${d.name}`} className="size-16 rounded-lg object-cover" />}
            <input type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label={`Imagen de ${d.name}`} className={file} />
          </div>
        </CatalogForm>
        <CatalogForm intent="dish_delete" id={d.id} submit="Eliminar plato" confirmText={`¿Eliminar el plato ${d.name}?`} />

        <SubTitle>Porciones</SubTitle>
        {portions.map((p) => <div key={p.id} className="flex flex-wrap items-end gap-x-2"><CatalogForm intent="portion_update" id={p.id} submit="Guardar">
          <Field label="Porción"><input name="name" defaultValue={p.name} required aria-label={`Porción ${p.name}`} className={inp} /></Field>
          <Field label="Precio Bs"><input name="price" defaultValue={bs(p.price_cents)} inputMode="decimal" required aria-label={`Precio de ${p.name} en Bs`} className={`${inp} w-24`} /></Field>
          <Field label="Orden"><input name="position" type="number" min={0} defaultValue={p.position} aria-label={`Orden de ${p.name}`} className={`${inp} w-20`} /></Field>
        </CatalogForm>
        <CatalogForm intent="portion_delete" id={p.id} submit="Eliminar" confirmText={`¿Eliminar la porción ${p.name}?`} /></div>)}
        <CatalogForm intent="portion_add" id={d.id} submit="Agregar porción">
          <input name="name" required aria-label={`Nueva porción de ${d.name}`} placeholder="Nueva porción" className={inp} />
          <input name="price" inputMode="decimal" required aria-label={`Precio nueva porción de ${d.name}`} placeholder="Precio Bs" className={`${inp} w-24`} />
        </CatalogForm>

        <SubTitle>Extras</SubTitle>
        {d.dish_extras.map((x) => <div key={x.id} className="flex flex-wrap items-end gap-x-2"><CatalogForm intent="extra_update" id={x.id} submit="Guardar">
          <input name="name" defaultValue={x.name} required aria-label={`Extra ${x.name}`} className={inp} />
          <input name="price" defaultValue={bs(x.price_cents)} inputMode="decimal" required aria-label={`Precio de ${x.name} en Bs`} className={`${inp} w-24`} />
        </CatalogForm>
        <CatalogForm intent="extra_delete" id={x.id} submit="Eliminar" confirmText={`¿Eliminar el extra ${x.name}?`} /></div>)}
        <CatalogForm intent="extra_add" id={d.id} submit="Agregar extra">
          <input name="name" required aria-label={`Nuevo extra de ${d.name}`} placeholder="Nuevo extra" className={inp} />
          <input name="price" inputMode="decimal" required aria-label={`Precio nuevo extra de ${d.name}`} placeholder="Precio Bs" className={`${inp} w-24`} />
        </CatalogForm>

        <SubTitle>Ingredientes que se pueden quitar</SubTitle>
        <ul className="mt-2 flex flex-wrap gap-2">
          {d.dish_ingredients.map((i) => <li key={i.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface pl-3 text-sm text-ink">{i.name}
            <CatalogForm intent="ingredient_delete" id={i.id} submit="Quitar de la lista" className="flex" /></li>)}
        </ul>
        <CatalogForm intent="ingredient_add" id={d.id} submit="Agregar ingrediente">
          <input name="name" required aria-label={`Nuevo ingrediente de ${d.name}`} placeholder="Ingrediente" className={inp} />
        </CatalogForm>

        <SubTitle>Alérgenos que contiene (informativo)</SubTitle>
        <CatalogForm intent="allergens_set" id={d.id} submit="Guardar alérgenos">
          <div className="grid basis-full grid-cols-2 gap-x-4 sm:grid-cols-3">
            {allergens.map((a) => <Check key={a.code} name="allergen" value={a.code} defaultChecked={has.has(a.code)}>{a.name}</Check>)}
          </div>
        </CatalogForm>
      </div>
    </details>;
}

async function Catalogo() {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local, error: localError } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (localError) return loadError;
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const [{ data: cats, error: catsError }, { data: dishes, error: dishesError }, { data: allergens, error: allergensError }] = await Promise.all([
    client.from("categories").select("id, name, position, active").eq("local_id", local.id).order("position"),
    client.from("dishes").select(
      "id, category_id, name, description, image_path, available, daily_quota, position, active, " +
      "dish_portions(id, name, price_cents, position), dish_extras(id, name, price_cents), dish_ingredients(id, name), dish_allergens(allergen_code)",
    ).eq("local_id", local.id).order("position"),
    client.from("allergens").select("code, name").order("name"),
  ]);
  // Con una lectura a medias, guardar un formulario borraría lo que no se cargó (p. ej. los alérgenos).
  if (catsError || dishesError || allergensError) return loadError;
  const categories = (cats ?? []) as Cat[];
  const all = (dishes ?? []) as unknown as Dish[];
  const imageUrl = (p: string | null) => (p ? client.storage.from("dish-images").getPublicUrl(p).data.publicUrl : null);

  return <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[11px] font-bold tracking-wide text-ink-muted">{all.length} {all.length === 1 ? "plato" : "platos"} en {categories.length} {categories.length === 1 ? "categoría" : "categorías"}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">Menú y Catálogo</h1>
        <p className="mt-1 text-sm text-ink-muted">Administra categorías, platos, precios y opciones.</p>
      </div>
      {categories.length > 0 && <a href="#nuevo-plato" className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-brand-strong px-4 text-[13px] font-semibold text-surface hover:bg-brand-strong/90">
        <Plus aria-hidden className="size-4" />Nuevo plato</a>}
    </div>

    <div className={columns}>
      <div className="min-w-0">
        <section className={`${card} p-4`}>
          <h2 className="text-lg font-semibold text-ink">Categorías</h2>
          <ul className="mt-3 grid gap-1">
            {categories.map((c) => <li key={c.id} data-testid={`categoria-${c.name}`}>
              <details className="group rounded-lg open:bg-bg">
                <summary className={`${summaryRow} min-h-12 rounded-lg px-3 hover:bg-bg`}>
                  <span className="min-w-0 flex-1 text-[13px] font-semibold break-words text-ink">{c.name}</span>
                  {!c.active && <span className={`${pill} border border-border text-ink-muted`}>Oculta</span>}
                  <span className={`${pill} bg-bg text-ink-muted group-open:bg-surface`}>{all.filter((d) => d.category_id === c.id).length}</span>
                  <ChevronDown aria-hidden className="size-4 text-ink-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-3 pb-3">
                  <CatalogForm intent="cat_update" id={c.id} submit="Guardar">
                    <Field label="Nombre" className="flex-1"><input name="name" defaultValue={c.name} required maxLength={80} aria-label={`Nombre de la categoría ${c.name}`} className={inp} /></Field>
                    <Field label="Orden"><input name="position" type="number" min={0} defaultValue={c.position} aria-label={`Orden de la categoría ${c.name}`} className={`${inp} w-20`} /></Field>
                    <Check name="active" defaultChecked={c.active}>Visible</Check>
                  </CatalogForm>
                  <CatalogForm intent="cat_delete" id={c.id} submit="Eliminar categoría" confirmText={`¿Eliminar la categoría ${c.name}?`} />
                </div>
              </details>
            </li>)}
          </ul>
          <CatalogForm intent="cat_create" submit="Crear categoría" className="mt-3 grid gap-2 border-t border-border pt-4">
            <input name="name" required maxLength={80} aria-label="Nueva categoría" placeholder="Ej.: Entradas" list="ejemplos-categoria" className={inp} />
            <datalist id="ejemplos-categoria">{CATEGORY_EXAMPLES.map((name) => <option key={name} value={name} />)}</datalist>
            <p className="text-[13px] text-ink-muted">Ejemplos: {CATEGORY_EXAMPLES.join(", ")}.</p>
          </CatalogForm>
        </section>
      </div>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
        {all.length === 0 ? <p className={`${card} p-4 text-sm text-ink-muted`}>Aún no hay platos.</p> :
          <DishList cells={dishCells} items={categories.flatMap((c) => all.filter((d) => d.category_id === c.id).map((d) => ({
            id: d.id, name: d.name, available: d.available,
            row: <DishRow d={d} category={c.name} cats={categories} allergens={allergens ?? []} imageUrl={imageUrl(d.image_path)} />,
          })))} />}

        <section id="nuevo-plato" className={`${card} scroll-mt-6 lg:scroll-mt-22 p-4`}>
          <h2 className="text-lg font-semibold text-ink">Nuevo plato</h2>
          {categories.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Crea primero una categoría.</p> :
            <CatalogForm intent="dish_create" submit="Crear plato" primary className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3">
              <CategorySelect cats={categories} />
              {/* Etiquetas visibles: el placeholder desaparece al escribir y con él la pista. */}
              <Field label="Nombre del plato"><input name="name" required maxLength={80} aria-label="Nombre del plato" className={inp} /></Field>
              <Field label="Descripción (opcional)"><input name="description" aria-label="Descripción" className={inp} /></Field>
              <Field label="Cupo diario (opcional, vacío = sin límite)"><input name="daily_quota" type="number" min={1} aria-label="Cupo diario" className={inp} /></Field>
              <p className={`mt-1 ${kicker}`}>Porciones y precios</p>
              <p className="-mt-2 text-[13px] text-ink-muted">Con un solo precio, deja el nombre vacío: el plato tendrá porción única. Con varias, nombra cada una.</p>
              {Array.from({ length: MAX_PORTIONS }, (_, i) => <div key={i} className="flex gap-2">
                <input name={`portion_name_${i}`} aria-label={`Porción ${i + 1}`} placeholder={i === 0 ? "Ej.: Entera" : "Ej.: Media"} className={`${inp} min-w-0 flex-1`} />
                <input name={`portion_price_${i}`} inputMode="decimal" aria-label={`Precio de la porción ${i + 1} en Bs`} placeholder="0,00" className={`${inp} w-28`} />
              </div>)}
              <input type="file" name="image" accept="image/png,image/jpeg,image/webp" aria-label="Imagen del plato" className={file} />
            </CatalogForm>}
        </section>
      </div>
    </div>
  </>;
}

export default function CatalogoPage() {
  return <AdminShell active="/admin/catalogo">
    <Suspense fallback={<AdminLoading />}><Catalogo /></Suspense>
  </AdminShell>;
}
