"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  availabilityMap, type Availability, type Extra, fromPriceCents, lineTotalCents, MAX_QTY, MAX_TEXT,
  type Portion, selectionError,
} from "@/lib/menu";
import { type CartItem } from "@/lib/cart";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

import { Cart } from "./cart";
import { TableStatus } from "./table-status";

type Category = { id: string; name: string };
type Dish = {
  id: string; category_id: string; name: string; description: string | null; image_path: string | null;
  dish_portions: Portion[]; dish_extras: Extra[]; dish_ingredients: { id: string; name: string }[];
  dish_allergens: { allergen_code: string }[];
};
type Allergen = { code: string; name: string };

const REFRESH_MS = 30_000;
const soldOut = (a: Availability | undefined) => !!a && !a.available;

export function Menu({ localId, sessionId, canOrder }: { localId: string; sessionId: string; canOrder: boolean }) {
  const [data, setData] = useState<{ categories: Category[]; dishes: Dish[]; allergens: Allergen[] } | null>(null);
  const [error, setError] = useState(false);
  const [avail, setAvail] = useState<Map<string, Availability>>(new Map());
  const [tab, setTab] = useState<string | null>(null);
  const [open, setOpen] = useState<Dish | null>(null);
  const [notice, setNotice] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [showStatus, setShowStatus] = useState(false);

  const refreshAvailability = useCallback(async () => {
    const res = await callRpc<Availability[]>("menu_availability", { p_local: localId });
    if (res.ok) setAvail(availabilityMap(res.data ?? []));
  }, [localId]);

  // RLS limita cart_items al dispositivo del comensal.
  const refreshCart = useCallback(async () => {
    const { data: rows } = await createBrowserSupabaseClient().from("cart_items")
      .select("id, dish_id, portion_id, qty, unit_price_cents, reserved_until").eq("session_id", sessionId).order("created_at");
    setCart((rows ?? []) as CartItem[]);
    await refreshAvailability();
  }, [sessionId, refreshAvailability]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    (async () => {
      const [c, d, a] = await Promise.all([
        client.from("categories").select("id, name").eq("local_id", localId).eq("active", true).order("position"),
        client.from("dishes").select(
          "id, category_id, name, description, image_path, dish_portions(id, name, price_cents, position), " +
          "dish_extras(id, name, price_cents), dish_ingredients(id, name), dish_allergens(allergen_code)",
        ).eq("local_id", localId).eq("active", true).order("position"),
        client.from("allergens").select("code, name").order("name"),
      ]);
      if (c.error || d.error || a.error) return setError(true);
      const categories = (c.data ?? []) as Category[];
      setData({ categories, dishes: (d.data ?? []) as unknown as Dish[], allergens: (a.data ?? []) as Allergen[] });
      setTab(categories[0]?.id ?? null);
      await refreshCart();
    })().catch(() => setError(true));

    // Los cambios de pedidos de la mesa avisan por el tópico de la sesión; el intervalo cubre el resto
    // (interruptores del plato, reservas vencidas).
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } });
    client.realtime.setAuth().then(() => {
      channel.on("broadcast", { event: "change" }, () => void refreshAvailability()).subscribe();
    });
    const timer = setInterval(() => void refreshAvailability(), REFRESH_MS);
    return () => {
      clearInterval(timer);
      void client.removeChannel(channel);
    };
  }, [localId, sessionId, refreshAvailability, refreshCart]);

  if (error) return <p role="alert">No pudimos cargar el menú. Recarga la página.</p>;
  if (!data) return <p>Cargando menú…</p>;
  if (!data.categories.length) return <p>El menú aún no tiene platos.</p>;

  const client = createBrowserSupabaseClient();
  const imageUrl = (p: string | null) => (p ? client.storage.from("dish-images").getPublicUrl(p).data.publicUrl : null);
  const dishes = data.dishes.filter((d) => d.category_id === tab && d.dish_portions.length > 0);

  return (
    <section className="flex flex-col gap-3" aria-label="Menú">
      <h1 className="text-2xl font-semibold text-ink">Menú</h1>
      <Button variant="outline" onClick={() => setShowCart(true)}>Ver carrito ({cart.reduce((n, i) => n + i.qty, 0)})</Button>
      <Button variant="outline" onClick={() => setShowStatus(true)}>Pedido de la mesa</Button>
      <div role="tablist" aria-label="Categorías" className="sticky top-0 z-10 -mx-6 flex gap-2 overflow-x-auto bg-background px-6 py-2">
        {data.categories.map((c) => (
          <button
            key={c.id} type="button" role="tab" id={`tab-${c.id}`} aria-selected={tab === c.id} aria-controls="panel-dishes"
            onClick={() => setTab(c.id)}
            className={`min-h-11 shrink-0 rounded-full border px-4 text-sm ${tab === c.id ? "bg-primary text-primary-foreground" : "bg-surface"}`}
          >{c.name}</button>
        ))}
      </div>
      {notice && <p role="status" className="rounded-card border border-border bg-surface p-3">{notice}</p>}
      <ul role="tabpanel" id="panel-dishes" aria-labelledby={tab ? `tab-${tab}` : undefined} className="flex flex-col gap-3">
        {dishes.map((d) => {
          const a = avail.get(d.id);
          const out = soldOut(a);
          const from = fromPriceCents(d.dish_portions);
          const src = imageUrl(d.image_path);
          return (
            <li key={d.id} data-testid={`plato-${d.name}`} className="flex gap-3 rounded-card border border-border bg-surface p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {src && <img src={src} alt={d.name} className="size-20 shrink-0 rounded-md object-cover" />}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <h2 className="font-medium text-ink">{d.name}</h2>
                {from !== null && <p className="text-sm">desde {formatBs(from)}</p>}
                {out && <p className="text-sm font-semibold">Agotado</p>}
              </div>
              <Button
                size="lg" disabled={out} aria-label={`Agregar ${d.name}`}
                onClick={() => setOpen(d)}
              >+</Button>
            </li>
          );
        })}
      </ul>
      {open && (
        <Detail
          dish={open} sessionId={sessionId} allergens={data.allergens} remaining={avail.get(open.id)?.remaining ?? null} canOrder={canOrder}
          onClose={() => setOpen(null)}
          onAdd={(msg) => { setOpen(null); setNotice(msg); void refreshCart(); }}
        />
      )}
      {showStatus && <TableStatus sessionId={sessionId} onClose={() => setShowStatus(false)} />}
      {showCart && (
        <Cart
          items={cart} sessionId={sessionId} names={new Map(data.dishes.map((d) => [d.id, d.name]))}
          onChange={refreshCart} onClose={() => setShowCart(false)}
        />
      )}
    </section>
  );
}

function Detail({ dish, sessionId, allergens, remaining, canOrder, onClose, onAdd }: {
  dish: Dish; sessionId: string; allergens: Allergen[]; remaining: number | null; canOrder: boolean; onClose: () => void; onAdd: (msg: string) => void;
}) {
  const portions = [...dish.dish_portions].sort((a, b) => a.position - b.position);
  const [portionId, setPortionId] = useState<string | null>(portions.length === 1 ? portions[0].id : null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [allergyNote, setAllergyNote] = useState("");
  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const portion = portions.find((p) => p.id === portionId);
  const total = portion ? lineTotalCents(portion, dish.dish_extras.filter((e) => extraIds.includes(e.id)), qty) : null;
  const own = new Set(dish.dish_allergens.map((x) => x.allergen_code));

  async function submit() {
    const err = selectionError({ portionId, allergyNote, notes, qty }, remaining);
    setError(err ?? "");
    if (err) return;
    setBusy(true);
    const res = await callRpc("add_to_cart", {
      p_session: sessionId, p_dish: dish.id, p_portion: portionId, p_removed: removed, p_extras: extraIds, p_qty: qty,
      p_notes: notes || null, p_allergens: codes, p_allergy_note: allergyNote || null,
    });
    setBusy(false);
    if (!res.ok) return setError(getErrorMessage(res.code));
    onAdd(`${qty} × ${dish.name} agregado al carrito.`);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={dish.name} className="fixed inset-0 z-20 overflow-y-auto bg-background p-6">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">{dish.name}</h2>
        {dish.description && <p className="text-sm">{dish.description}</p>}
        {own.size > 0 && (
          <p className="text-sm">Contiene: {allergens.filter((a) => own.has(a.code)).map((a) => a.name).join(", ")}</p>
        )}

        <fieldset className="flex flex-col gap-1">
          <legend className="font-medium">Porción (obligatoria)</legend>
          {portions.map((p) => (
            <label key={p.id} className="flex min-h-11 items-center gap-2">
              <input type="radio" name="portion" value={p.id} checked={portionId === p.id} onChange={() => setPortionId(p.id)} />
              {p.name} · {formatBs(p.price_cents)}
            </label>
          ))}
        </fieldset>

        {dish.dish_ingredients.length > 0 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="font-medium">Quitar ingredientes</legend>
            {dish.dish_ingredients.map((i) => (
              <label key={i.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={removed.includes(i.id)} onChange={() => toggle(removed, setRemoved, i.id)} />
                Sin {i.name}
              </label>
            ))}
          </fieldset>
        )}

        {dish.dish_extras.length > 0 && (
          <fieldset className="flex flex-col gap-1">
            <legend className="font-medium">Extras</legend>
            {dish.dish_extras.map((e) => (
              <label key={e.id} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" checked={extraIds.includes(e.id)} onChange={() => toggle(extraIds, setExtraIds, e.id)} />
                {e.name} · +{formatBs(e.price_cents)}
              </label>
            ))}
          </fieldset>
        )}

        <fieldset className="flex flex-col gap-1">
          <legend className="font-medium">¿Tienes alguna alergia?</legend>
          <div className="flex flex-wrap gap-2">
            {allergens.map((a) => (
              <label key={a.code} className="flex min-h-11 items-center gap-1 rounded-full border px-3 text-sm">
                <input type="checkbox" checked={codes.includes(a.code)} onChange={() => toggle(codes, setCodes, a.code)} />
                {a.name}
              </label>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Cuéntanos más sobre tu alergia
            <textarea value={allergyNote} onChange={(e) => setAllergyNote(e.target.value)} aria-invalid={allergyNote.length > MAX_TEXT}
              className="rounded-md border p-2" rows={2} />
            <span aria-live="polite">{allergyNote.length}/{MAX_TEXT}</span>
          </label>
        </fieldset>

        <label className="flex flex-col gap-1 text-sm">
          Notas para la cocina
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} aria-invalid={notes.length > MAX_TEXT}
            className="rounded-md border p-2" rows={2} />
          <span aria-live="polite">{notes.length}/{MAX_TEXT}</span>
        </label>

        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(qty - 1)}>−</Button>
          <span aria-label="Cantidad">{qty}</span>
          <Button type="button" variant="outline" aria-label="Más" disabled={qty >= MAX_QTY} onClick={() => setQty(qty + 1)}>+</Button>
        </div>

        {error && <p role="alert" className="font-semibold">{error}</p>}
        {!canOrder && <p role="status">El local no está recibiendo pedidos</p>}
        <Button size="lg" disabled={!canOrder || busy} onClick={() => void submit()}>
          Agregar{total !== null ? ` · ${formatBs(total)}` : ""}
        </Button>
        <Button size="lg" variant="outline" onClick={onClose}>Cerrar</Button>
      </div>
    </div>
  );
}
