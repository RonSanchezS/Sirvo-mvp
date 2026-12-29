"use client";

import {
  ArrowLeft, ArrowRight, Ban, Check, ChevronRight, CircleAlert, CircleCheck, Clock, Info, Minus, Plus, ReceiptText, ShoppingBag,
  Utensils, X,
} from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type SyntheticEvent, useCallback, useEffect, useRef, useState } from "react";

import { Pop } from "@/components/motion/pop";
import { Sheet, SheetDragZone } from "@/components/motion/screen";
import { Button } from "@/components/ui/button";
import {
  ALL_CATEGORIES, ALL_CATEGORIES_LABEL, availabilityMap, type Availability, dishesForTab, EMPTY_CATEGORY, type Extra, fromPriceCents, isSoldOut,
  lineTotalCents, MAX_QTY, MAX_TEXT, type Portion, selectionError,
} from "@/lib/menu";
import { cartTotalCents } from "@/lib/cart";
import { dinerErrorMessage, NOT_ORDERING_NOTICE } from "@/lib/join";
import { BAR, FADE_IN, LIST_ITEM, SPRING } from "@/lib/motion";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";
import { watchSession } from "@/lib/session-channel";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

import { CallWaiter } from "./call-waiter";
import { Cart, type CartLine } from "./cart";
import { MenuSkeleton } from "./skeletons";
import { TableClosed } from "./table-closed";
import { TableStatus } from "./table-status";
import { ErrorScreen, SECTION_TITLE } from "./ui";

export type Category = { id: string; name: string };
export type Dish = {
  id: string; category_id: string; name: string; description: string | null; image_path: string | null;
  dish_portions: Portion[]; dish_extras: Extra[]; dish_ingredients: { id: string; name: string }[];
  dish_allergens: { allergen_code: string }[];
};
export type Allergen = { code: string; name: string };
export type MenuData = { categories: Category[]; dishes: Dish[]; allergens: Allergen[] };
/** Selección del mesero (F5.3): viaja en el jsonb de staff_submit_order en vez del carrito del dispositivo. */
export type PickedItem = {
  dish_id: string; portion_id: string; removed: string[]; extras: string[]; qty: number; notes: string | null;
  allergens: string[]; allergy_note: string | null; label: string; unit_price_cents: number;
};

/** Menú activo del local. Lo usan el comensal y el pedido del mesero. */
export async function loadMenu(localId: string): Promise<MenuData> {
  const client = createBrowserSupabaseClient();
  const [c, d, a] = await Promise.all([
    client.from("categories").select("id, name").eq("local_id", localId).eq("active", true).order("position"),
    client.from("dishes").select(
      "id, category_id, name, description, image_path, dish_portions(id, name, price_cents, position), " +
      "dish_extras(id, name, price_cents), dish_ingredients(id, name), dish_allergens(allergen_code)",
    ).eq("local_id", localId).eq("active", true).order("position"),
    client.from("allergens").select("code, name").order("name"),
  ]);
  if (c.error || d.error || a.error) throw new Error("menu");
  return { categories: (c.data ?? []) as Category[], dishes: (d.data ?? []) as unknown as Dish[], allergens: (a.data ?? []) as Allergen[] };
}

const REFRESH_MS = 30_000;
/** C17: la foto funde al cargar; si falla queda el fondo del contenedor, como antes. */
const markLoaded = (e: SyntheticEvent<HTMLImageElement>) => { e.currentTarget.dataset.loaded = "true"; };

export function Menu({ localId, sessionId, tableId: joinedTableId, canOrder, locationCheck, localName, tableNumber, onAccount, onRejoin }: {
  localId: string; sessionId: string; tableId: string; canOrder: boolean; locationCheck: boolean; localName: string; tableNumber: number; onAccount: () => void;
  /** Vuelve a entrar a la mesa. Con la sesión que se cerró, sigue pidiendo en su última mesa. */
  onRejoin: (closedSession?: string) => Promise<void>;
}) {
  const [data, setData] = useState<MenuData | null>(null);
  const [error, setError] = useState(false);
  const [avail, setAvail] = useState<Map<string, Availability>>(new Map());
  const [tab, setTab] = useState<string>(ALL_CATEGORIES);
  const [open, setOpen] = useState<Dish | null>(null);
  // "+" de un plato con una sola porción: contador en la tarjeta para agregar sin abrir el detalle (plan §5, menú).
  const [quick, setQuick] = useState<{ dishId: string; qty: number } | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState("");
  const quickAddRef = useRef<HTMLButtonElement>(null);
  const lastQuick = useRef<string | null>(null);
  // Al abrir el contador el foco va a "Agregar"; al cerrarlo vuelve al "+" de ese plato.
  useEffect(() => {
    if (quick?.dishId) {
      lastQuick.current = quick.dishId;
      quickAddRef.current?.focus();
    } else if (lastQuick.current) {
      document.querySelector<HTMLButtonElement>(`[data-plus="${lastQuick.current}"]`)?.focus();
      lastQuick.current = null;
    }
  }, [quick?.dishId]);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(t);
  }, [notice]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [askLocation, setAskLocation] = useState(locationCheck);
  const [showStatus, setShowStatus] = useState(false);
  const [sessionPulse, setSessionPulse] = useState(0); // sube con cada aviso o reconexión del canal de la sesión
  const [closed, setClosed] = useState(false);
  const tableId = useRef(joinedTableId);

  // D13 cierra la mesa sola (saldo 0 y nada en curso). Sin esto el comensal seguiría en el menú y al pedir vería un error.
  useEffect(() => {
    let current = true;
    void createBrowserSupabaseClient().from("table_sessions").select("status, table_id").eq("id", sessionId).maybeSingle()
      .then(({ data: s }) => {
        if (!current || !s) return;
        if (s.status === "closed") {
          setClosed(true);
          return;
        }
        // El mesero trasladó la mesa: join_table devuelve la misma sesión con el número nuevo.
        if (tableId.current && tableId.current !== s.table_id) void onRejoin();
        tableId.current = s.table_id;
      });
    return () => { current = false; };
  }, [sessionId, sessionPulse, onRejoin]);

  const refreshAvailability = useCallback(async () => {
    const res = await callRpc<Availability[]>("menu_availability", { p_local: localId });
    if (res.ok) setAvail(availabilityMap(res.data ?? []));
  }, [localId]);

  // RLS limita cart_items al dispositivo del comensal.
  const refreshCart = useCallback(async () => {
    const { data: rows, error } = await createBrowserSupabaseClient().from("cart_items")
      .select("id, dish_id, portion_id, qty, unit_price_cents, reserved_until, removed_ingredients, extras, notes, allergens, allergy_note").eq("session_id", sessionId).order("created_at");
    if (!error) setCart((rows ?? []) as CartLine[]);
    await refreshAvailability();
  }, [sessionId, refreshAvailability]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    (async () => {
      const menu = await loadMenu(localId);
      setData(menu);
      await refreshCart();
    })().catch(() => setError(true));

    // Los cambios de pedidos de la mesa avisan por el tópico de la sesión; el intervalo cubre el resto
    // (interruptores del plato, reservas vencidas, avisos perdidos).
    const pulse = () => setSessionPulse((n) => n + 1);
    const stop = watchSession(client, sessionId, () => { void refreshAvailability(); pulse(); }, pulse);
    const timer = setInterval(() => { void refreshAvailability(); pulse(); }, REFRESH_MS);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, [localId, sessionId, refreshAvailability, refreshCart]);

  if (error) return <ErrorScreen message="No pudimos cargar el menú." />;
  if (!data) return <MenuSkeleton />;

  const client = createBrowserSupabaseClient();
  const imageUrl = (p: string | null) => (p ? client.storage.from("dish-images").getPublicUrl(p).data.publicUrl : null);
  const dishes = dishesForTab(data.dishes, data.categories.map((c) => c.id), tab);
  const all = tab === ALL_CATEGORIES;

  function plus(d: Dish) {
    setQuickError("");
    // Varias porciones (o la mesa aún sin permiso para pedir): el detalle decide y explica.
    if (d.dish_portions.length !== 1 || !canOrder) return setOpen(d);
    setQuick({ dishId: d.id, qty: 1 });
  }

  async function quickAdd(d: Dish, qty: number) {
    if (quickBusy) return;
    setQuickBusy(true);
    setQuickError("");
    const res = await callRpc("add_to_cart", {
      p_session: sessionId, p_dish: d.id, p_portion: d.dish_portions[0].id, p_removed: [], p_extras: [], p_qty: qty,
      p_notes: null, p_allergens: [], p_allergy_note: null,
    });
    setQuickBusy(false);
    if (!res.ok) return setQuickError(dinerErrorMessage(res.code));
    setQuick(null);
    setNotice(`${qty} × ${d.name} agregado a tu pedido.`);
    void refreshCart();
  }
  const tabs = [{ id: ALL_CATEGORIES, name: ALL_CATEGORIES_LABEL }, ...data.categories];
  const categoryName = new Map(data.categories.map((c) => [c.id, c.name]));
  const count = cart.reduce((n, i) => n + i.qty, 0);
  const dishById = new Map(data.dishes.map((d) => [d.id, d]));
  /** Porción, cambios, notas y alergia del ítem (Stitch "Revisar Pedido"). La porción única no se nombra (D8). */
  const cartDetail = (i: CartLine) => {
    const d = dishById.get(i.dish_id);
    const allergy = [...data.allergens.filter((a) => i.allergens.includes(a.code)).map((a) => a.name), i.allergy_note].filter(Boolean).join(", ");
    return [
      d && d.dish_portions.length > 1 && d.dish_portions.find((p) => p.id === i.portion_id)?.name,
      ...i.removed_ingredients.map((name) => `Sin ${name.toLowerCase()}`),
      ...i.extras.map((x) => `Con ${x.name.toLowerCase()} (+${formatBs(x.price_cents)})`),
      i.notes,
      allergy && `Alergia: ${allergy}`,
    ].filter(Boolean).join(" · ");
  };

  // Stitch "Menú Digital – Mesa 5" (variante con botón "Mesero" en el encabezado).
  return (
    <section className="mx-auto flex min-h-dvh max-w-md flex-col" aria-label="Menú">
      <header className="sticky top-0 z-10 border-b border-border bg-surface">
        <div className="flex min-h-14 items-center justify-between gap-2 px-4 py-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-surface">
              <Utensils aria-hidden="true" className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col">
              <h1 className="truncate text-[13px] leading-tight font-semibold text-ink">{localName}</h1>
              <span className="flex items-center gap-1 text-[11px] font-bold tracking-wide text-ink-muted">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-success" />Mesa {tableNumber}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <CallWaiter short sessionId={sessionId} pulse={sessionPulse} className="rounded-full bg-gold/40 px-3 text-ink hover:bg-gold/60" />
          </div>
        </div>
        {data.categories.length > 0 && (
          // Los bordes se difuminan para indicar que hay más secciones. layoutRoot y layoutScroll: la píldora no arrastra el scroll de la página ni el del rail.
          <m.div layoutRoot layoutScroll role="tablist" aria-label="Categorías"
            className="flex gap-1 overflow-x-auto px-4 pb-1 [mask-image:linear-gradient(to_right,transparent,black_1rem,black_calc(100%-1rem),transparent)] [scrollbar-width:none]">
            {tabs.map((c) => (
              <button
                key={c.id} type="button" role="tab" id={`tab-${c.id}`} aria-selected={tab === c.id} aria-controls="panel-dishes"
                onClick={(e) => { setTab(c.id); window.scrollTo({ top: 0 }); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); }}
                className={`relative min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold outline-none transition-colors duration-100 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset motion-reduce:transition-none ${
                  tab === c.id ? "text-brand-strong" : "text-ink-muted hover:text-ink"
                }`}
              >
                {tab === c.id && (
                  <m.span layoutId="menu-tab-pill" transition={SPRING.layout} aria-hidden="true"
                    className="absolute inset-x-0 inset-y-1 rounded-full border border-brand/25 bg-brand/10" />
                )}
                <span className="relative">{c.name}</span>
              </button>
            ))}
          </m.div>
        )}
      </header>

      {/* isolate: los botones de las tarjetas (z-10) no compiten con el encabezado fijo. */}
      <div className="relative isolate flex flex-col gap-3 px-4 pt-3 pb-28">
        {!canOrder && (
          <p role="status" className="flex items-center gap-2 rounded-card border border-border bg-surface px-3.5 py-2.5 text-[13px] font-bold text-ink">
            <CircleAlert aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />
            {NOT_ORDERING_NOTICE}
          </p>
        )}
        <AnimatePresence initial={false} mode="popLayout">
          {notice && (
            <m.p key={notice} variants={LIST_ITEM} initial="initial" animate="animate" exit="exit" role="status"
              className="flex items-center gap-2 rounded-card border border-border bg-surface px-3.5 py-2.5 text-[13px] font-semibold text-ink">
              <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />
              {notice}
            </m.p>
          )}
        </AnimatePresence>
        <m.button type="button" layout="position" transition={{ layout: SPRING.layout }} onClick={() => setShowStatus(true)}
          className="flex min-h-12 items-center justify-between gap-2 rounded-card border border-border bg-surface px-3.5 text-left text-[15px] font-semibold text-ink hover:bg-bg">
          <span className="flex items-center gap-2">
            <ReceiptText aria-hidden="true" className="size-5 shrink-0 text-ink-muted" />
            <span className="flex flex-col leading-tight">Pedido de la mesa<span className="text-[13px] font-normal text-ink-muted">Estado y cuenta</span></span>
          </span>
          <ChevronRight aria-hidden="true" className="size-5 text-ink-muted" />
        </m.button>

        {!data.categories.length || (all && !dishes.length) ? (
          <p className="py-8 text-center text-ink-muted">El menú aún no tiene platos.</p>
        ) : !dishes.length ? (
          <p role="tabpanel" id="panel-dishes" aria-labelledby={`tab-${tab}`} className="flex flex-col items-center gap-2 py-8 text-center text-ink-muted">
            <Utensils aria-hidden="true" className="size-6" />{EMPTY_CATEGORY}
          </p>
        ) : (
          <div role="tabpanel" id="panel-dishes" aria-labelledby={`tab-${tab}`}>
          <m.ul key={tab} layout="position" transition={{ layout: SPRING.layout }} className="flex flex-col gap-3">
            {dishes.flatMap((d, i) => {
              const a = avail.get(d.id);
              const out = isSoldOut(avail, d.id);
              const from = fromPriceCents(d.dish_portions);
              const src = imageUrl(d.image_path);
              // En "Ver todos" cada categoría abre con su título.
              const heading = all && dishes[i - 1]?.category_id !== d.category_id && (
                <li key={`h-${d.category_id}`} className="pt-2 first:pt-0"><h2 className={SECTION_TITLE}>{categoryName.get(d.category_id)}</h2></li>
              );
              const Name = all ? "h3" : "h2";
              return [heading,
                <m.li key={d.id} custom={i} variants={LIST_ITEM} initial="initial" animate="animate" data-testid={`plato-${d.name}`} className="relative rounded-card border border-border bg-surface p-3">
                  <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 flex-col pr-1">
                    {out && (
                      <span className="mb-1 inline-flex w-fit items-center gap-1 rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-bold tracking-wide text-ink">
                        <Ban aria-hidden="true" className="size-3" />Agotado
                      </span>
                    )}
                    {!out && a?.remaining != null && (
                      <span className="mb-1 inline-flex w-fit items-center gap-1 rounded-full bg-gold/40 px-2 py-0.5 text-[11px] font-bold tracking-wide text-ink">
                        <Clock aria-hidden="true" className="size-3" />{a.remaining === 1 ? "Queda 1" : `Quedan ${a.remaining}`}
                      </span>
                    )}
                    {/* Tocar la tarjeta abre el detalle: el botón del nombre se estira sobre toda la tarjeta. */}
                    <Name className="line-clamp-2 text-lg leading-tight font-semibold text-ink">
                      <button type="button" disabled={out} onClick={() => setOpen(d)}
                        className="text-left after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:ring-3 focus-visible:after:ring-ring/50">
                        {d.name}
                      </button>
                    </Name>
                    {from !== null && <p className="mt-2.5 text-lg font-bold tracking-tight text-brand-strong">{d.dish_portions.length > 1 && "desde "}{formatBs(from)}</p>}
                  </div>
                  {/* La foto deja pasar el toque al botón estirado del nombre, que abre el detalle; el "+" lo recupera. */}
                  <div className="pointer-events-none relative size-24 shrink-0 overflow-hidden rounded-card bg-bg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {src && <img src={src} alt="" loading="lazy" onLoad={markLoaded} onError={markLoaded}
                      className={`size-full object-cover opacity-0 transition-opacity duration-200 motion-reduce:transition-none ${out ? "data-[loaded=true]:opacity-50" : "data-[loaded=true]:opacity-100"}`} />}
                    {quick?.dishId !== d.id && (
                      <button
                        type="button" disabled={out} aria-label={`Agregar ${d.name}`} data-plus={d.id} onClick={() => plus(d)}
                        className="group pointer-events-auto absolute right-0 bottom-0 z-10 flex size-12 items-end justify-end rounded-full p-1.5"
                      >
                        <span className="flex size-8 items-center justify-center rounded-full bg-brand-strong text-surface group-disabled:bg-ink-muted">
                          <Plus aria-hidden="true" className="size-[18px]" strokeWidth={3} />
                        </span>
                      </button>
                    )}
                  </div>
                  </div>
                  {quick?.dishId === d.id && (() => {
                    const max = Math.min(MAX_QTY, a?.remaining ?? MAX_QTY);
                    return (
                      <div role="group" aria-label={`Cantidad de ${d.name}`} className={`relative z-10 mt-3 flex flex-col gap-2 ${FADE_IN}`}>
                        <div className="flex items-center gap-2">
                          <div className="flex shrink-0 items-center rounded-full border border-border bg-bg">
                            <button type="button" aria-label={quick.qty <= 1 ? "Cancelar" : "Menos"} disabled={quickBusy}
                              onClick={() => (quick.qty <= 1 ? setQuick(null) : setQuick({ ...quick, qty: quick.qty - 1 }))}
                              className="flex size-11 items-center justify-center rounded-full text-ink disabled:text-ink-muted">
                              <Minus aria-hidden="true" className="size-5" />
                            </button>
                            <span role="status" className="w-7 text-center text-lg font-bold text-ink"><span className="sr-only">Cantidad: </span>{quick.qty}</span>
                            <button type="button" aria-label="Más" disabled={quickBusy || quick.qty >= max}
                              onClick={() => setQuick({ ...quick, qty: quick.qty + 1 })}
                              className="flex size-11 items-center justify-center rounded-full text-ink disabled:text-ink-muted">
                              <Plus aria-hidden="true" className="size-5" />
                            </button>
                          </div>
                          <Button ref={quickAddRef} className="h-11 min-w-0 flex-1 rounded-full text-sm font-bold" disabled={quickBusy}
                            onClick={() => void quickAdd(d, quick.qty)}>
                            Agregar · <span className="whitespace-nowrap">{formatBs(d.dish_portions[0].price_cents * quick.qty)}</span>
                          </Button>
                        </div>
                        {quickError && <p role="alert" className="text-sm font-semibold text-brand-strong">{quickError}</p>}
                      </div>
                    );
                  })()}
                </m.li>,
              ];
            })}
          </m.ul>
          </div>
        )}
      </div>

      <AnimatePresence>
        {count > 0 && (
        <m.div key="cart-bar" variants={BAR} initial="initial" animate="animate" exit="exit"
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 mx-auto max-w-md">
          <button type="button" onClick={() => setShowCart(true)}
            className="flex min-h-[54px] w-full items-center justify-between gap-1.5 rounded-card bg-brand-strong px-3 py-2.5 whitespace-nowrap text-surface">
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand">
                <ShoppingBag aria-hidden="true" className="size-5" />
              </span>
              <Pop value={count} className="text-[15px] font-bold">Ver pedido ({count})</Pop>
              <span aria-hidden="true" className="size-1 rounded-full bg-surface/60" />
              <Pop value={cartTotalCents(cart)} className="text-[15px] font-bold">{formatBs(cartTotalCents(cart))}</Pop>
            </span>
            {/* Si no cabe junto al total, "Resumen" baja a la segunda línea (oculta) y queda la flecha. */}
            <span className="flex h-8 min-w-0 flex-row-reverse flex-wrap justify-center gap-x-0.5 overflow-hidden rounded-lg bg-surface/15 px-1.5 text-[13px] leading-8 font-bold">
              <ArrowRight aria-hidden="true" className="h-8 w-[18px]" /><span>Resumen</span>
            </span>
          </button>
        </m.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <Detail key={open.id}
            dish={open} sessionId={sessionId} allergens={data.allergens} remaining={avail.get(open.id)?.remaining ?? null} canOrder={canOrder}
            imageUrl={imageUrl(open.image_path)}
            onClose={() => setOpen(null)}
            onAdd={(msg) => { setOpen(null); setNotice(msg); void refreshCart(); }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {closed && <TableClosed key="closed" localName={localName} tableNumber={tableNumber} onContinue={() => onRejoin(sessionId)} />}
      </AnimatePresence>
      <AnimatePresence>
        {showStatus && (
        <TableStatus key="table-status"
          sessionId={sessionId} tableNumber={tableNumber} pulse={sessionPulse} onClose={() => setShowStatus(false)} onAccount={onAccount}
        />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showCart && (
        <Cart key="cart"
          items={cart} sessionId={sessionId} tableNumber={tableNumber} names={new Map(data.dishes.map((d) => [d.id, d.name]))}
          detail={cartDetail} imageUrl={(id) => imageUrl(dishById.get(id)?.image_path ?? null)}
          askLocation={askLocation} onLocated={() => setAskLocation(false)}
          onChange={refreshCart} onClose={() => setShowCart(false)} onStatus={() => { setShowCart(false); setShowStatus(true); }}
        />
        )}
      </AnimatePresence>
    </section>
  );
}

export function Detail({ dish, sessionId, allergens, remaining, canOrder, imageUrl, onClose, onAdd, onPick }: {
  dish: Dish; sessionId: string; allergens: Allergen[]; remaining: number | null; canOrder: boolean; imageUrl: string | null;
  onClose: () => void; onAdd: (msg: string) => void;
  /** Si está, la selección vuelve al llamador en vez de ir a add_to_cart (pedido del mesero). */
  onPick?: (item: PickedItem) => void;
}) {
  const portions = [...dish.dish_portions].sort((a, b) => a.position - b.position);
  const [portionId, setPortionId] = useState<string | null>(portions.length === 1 ? portions[0].id : null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [extraIds, setExtraIds] = useState<string[]>([]);
  const [codes, setCodes] = useState<string[]>([]);
  const [allergyNote, setAllergyNote] = useState("");
  const [otherAllergy, setOtherAllergy] = useState(false); // "Otros" no es un alérgeno de la lista: va escrito en allergy_note
  const allergyNoteRef = useRef<HTMLTextAreaElement>(null);
  const portionRef = useRef<HTMLFieldSetElement>(null);
  const [notes, setNotes] = useState("");
  const [qty, setQty] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const portion = portions.find((p) => p.id === portionId);
  const total = portion ? lineTotalCents(portion, dish.dish_extras.filter((e) => extraIds.includes(e.id)), qty) : null;
  const own = new Set(dish.dish_allergens.map((x) => x.allergen_code));
  const shownPrice = portion?.price_cents ?? fromPriceCents(portions);
  const maxQty = Math.min(MAX_QTY, remaining ?? MAX_QTY);
  const portionMissing = !!error && !portionId;
  // Alergia marcada que el plato declara: se avisa antes de pedir, no cuando cocina lo rechaza.
  const conflicts = allergens.filter((a) => own.has(a.code) && codes.includes(a.code)).map((a) => a.name);

  async function submit() {
    const err = selectionError({ portionId, allergyNote, notes, qty, otherAllergy }, remaining);
    setError(err ?? "");
    if (err) {
      // El aviso queda junto al botón; el foco va al campo que falta para que se vea qué corregir.
      if (!portionId) {
        portionRef.current?.querySelector("input")?.focus({ preventScroll: true });
        const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        portionRef.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
      }
      else if (otherAllergy && !allergyNote.trim()) allergyNoteRef.current?.focus();
      return;
    }
    if (onPick && portion && total !== null) {
      return onPick({
        dish_id: dish.id, portion_id: portion.id, removed, extras: extraIds, qty, notes: notes || null, allergens: codes,
        allergy_note: allergyNote || null, label: portions.length > 1 ? `${dish.name} · ${portion.name}` : dish.name,
        unit_price_cents: total / qty,
      });
    }
    setBusy(true);
    const res = await callRpc("add_to_cart", {
      p_session: sessionId, p_dish: dish.id, p_portion: portionId, p_removed: removed, p_extras: extraIds, p_qty: qty,
      p_notes: notes || null, p_allergens: codes, p_allergy_note: allergyNote || null,
    });
    setBusy(false);
    if (!res.ok) return setError(dinerErrorMessage(res.code));
    onAdd(`${qty} × ${dish.name} agregado a tu pedido.`);
  }

  // Chip de casilla: el input queda accesible (sr-only) y la pastilla refleja su estado con borde, icono y tachado.
  const chip = "relative flex min-h-12 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold has-focus-visible:ring-3 has-focus-visible:ring-ring/50";
  const textarea = "w-full resize-none rounded-card border border-border bg-bg p-3.5 text-sm text-ink placeholder:text-ink-muted focus:bg-surface focus:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-brand-strong";

  // Stitch "Detalle de Plato – Silpancho": hoja a pantalla completa con barra inferior fija.
  return (
    <Sheet label={dish.name} onDismiss={onClose}
      footer={
          <div className="border-t border-border bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {error && <p role="alert" className="mx-auto mb-2 flex max-w-md items-center gap-1.5 text-sm font-semibold text-brand-strong">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />{error}</p>}
            <div className="mx-auto flex max-w-md items-center gap-2">
              <div className="flex shrink-0 items-center rounded-2xl bg-bg p-1">
                <button type="button" aria-label="Menos" disabled={qty <= 1} onClick={() => setQty(qty - 1)}
                  className="flex size-11 items-center justify-center rounded-xl bg-surface text-ink disabled:opacity-40">
                  <Minus aria-hidden="true" className="size-5" />
                </button>
                <span role="status" className="w-7 text-center text-lg font-bold text-ink"><span className="sr-only">Cantidad: </span>{qty}</span>
                <button type="button" aria-label="Más" disabled={qty >= maxQty} onClick={() => setQty(qty + 1)}
                  className="flex size-11 items-center justify-center rounded-xl bg-surface text-ink disabled:opacity-40">
                  <Plus aria-hidden="true" className="size-5" />
                </button>
              </div>
              <Button className="h-13 min-w-0 flex-1 rounded-2xl px-2 text-sm leading-tight font-bold whitespace-normal" disabled={!canOrder || busy} onClick={() => void submit()}>
                <span>Agregar al pedido{total !== null && <> · <span className="whitespace-nowrap">{formatBs(total)}</span></>}</span>
              </Button>
            </div>
          </div>
    }>
      <div className="mx-auto flex max-w-md flex-col pb-6">
        <SheetDragZone className="flex items-center justify-between px-2">
          <button type="button" aria-label="Volver al menú" onClick={onClose}
            className="group flex size-12 items-center justify-center rounded-full text-ink">
            <span className="flex size-8 items-center justify-center rounded-full bg-bg group-hover:bg-border"><ArrowLeft aria-hidden="true" className="size-[18px]" /></span>
          </button>
          <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-border" />
          <button type="button" aria-label="Cerrar" onClick={onClose}
            className="group flex size-12 items-center justify-center rounded-full text-ink">
            <span className="flex size-8 items-center justify-center rounded-full bg-bg group-hover:bg-border"><X aria-hidden="true" className="size-[18px]" /></span>
          </button>
        </SheetDragZone>

        {imageUrl && (
          <div className="px-4 pt-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt={dish.name} onLoad={markLoaded} onError={markLoaded}
              className="h-56 w-full rounded-2xl bg-bg object-cover opacity-0 transition-opacity duration-200 motion-reduce:transition-none data-[loaded=true]:opacity-100" />
          </div>
        )}

        <div className="px-4 pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold tracking-tight text-ink">{dish.name}</h2>
            {shownPrice !== null && <span className="text-xl font-bold tracking-tight whitespace-nowrap text-brand-strong">
              {!portion && portions.length > 1 && <span className="text-sm font-semibold">desde </span>}{formatBs(shownPrice)}</span>}
          </div>
          {remaining != null && remaining > 0 && (
            <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-gold/40 px-2 py-0.5 text-[11px] font-bold tracking-wide text-ink">
              <Clock aria-hidden="true" className="size-3" />{remaining === 1 ? "Queda 1" : `Quedan ${remaining}`}
            </span>
          )}
          {dish.description && <p className="mt-1 text-sm leading-relaxed text-ink-muted">{dish.description}</p>}
          {own.size > 0 && (
            <div role="group" className="mt-3 flex flex-wrap items-center gap-1" aria-label="Alérgenos del plato">
              <span className="text-[11px] font-bold tracking-wide text-ink-muted">Contiene:</span>
              {allergens.filter((a) => own.has(a.code)).map((a) => (
                <span key={a.code} className="rounded-md border border-border bg-bg px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-ink">{a.name}</span>
              ))}
            </div>
          )}
        </div>

        {/* D8: con una sola porción no se muestra el selector. */}
        {portions.length > 1 && (
          <>
            <div aria-hidden="true" className="my-4 h-2 w-full bg-bg" />

            <fieldset ref={portionRef} aria-describedby="portion-hint" className="px-4">
              <legend className={`flex w-full items-center justify-between gap-2 ${SECTION_TITLE}`}>
                Tamaño de porción
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide ${portionMissing ? "bg-brand-strong text-surface" : "bg-brand/10 text-brand-strong"}`}>Obligatorio</span>
              </legend>
              <p id="portion-hint" className={`flex items-center gap-1 text-[13px] ${portionMissing ? "font-semibold text-brand-strong" : "text-ink-muted"}`}>
                {portionMissing
                  ? <><CircleAlert aria-hidden="true" className="size-4 shrink-0" />Falta elegir el tamaño para agregar el plato</>
                  : "Elige el tamaño que mejor se adapte a tu apetito"}
              </p>
              <div className={`mt-3.5 grid grid-cols-2 gap-2 rounded-xl p-1 ${portionMissing ? "bg-brand/5 ring-2 ring-brand-strong" : "bg-bg"}`}>
                {portions.map((p) => (
                  <label key={p.id}
                    className="relative flex min-h-14 cursor-pointer flex-col transition-colors duration-100 motion-reduce:transition-none items-center justify-center rounded-lg px-3 py-3 text-center text-ink-muted has-checked:bg-brand-strong has-checked:text-surface has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                    <input type="radio" name="portion" value={p.id} checked={portionId === p.id} onChange={() => { setPortionId(p.id); setError(""); }} className="sr-only" />
                    <span className="text-[15px] font-semibold">{p.name}</span>
                    <span className="mt-0.5 text-[11px] font-bold tracking-wide">{formatBs(p.price_cents)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {dish.dish_ingredients.length > 0 && (
          <>
            <hr className="mx-4 my-6 border-border" />
            <fieldset className="px-4">
              <legend className={SECTION_TITLE}>Quitar ingredientes</legend>
              <div className="mt-3.5 flex flex-wrap gap-2.5">
                {dish.dish_ingredients.map((i) => {
                  const off = removed.includes(i.id);
                  return (
                    <label key={i.id} className={`${chip} ${off ? "border-dashed border-ink-muted bg-surface text-ink-muted" : "border-border bg-bg text-ink"}`}>
                      <input type="checkbox" aria-label={`Sin ${i.name}`} checked={off} onChange={() => toggle(removed, setRemoved, i.id)} className="sr-only" />
                      {off ? <X aria-hidden="true" className="size-[18px] text-brand-strong" /> : <Check aria-hidden="true" className="size-[18px] text-success" />}
                      <span className={off ? "line-through" : ""}>{i.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </>
        )}

        {dish.dish_extras.length > 0 && (
          <>
            <hr className="mx-4 my-6 border-border" />
            <fieldset className="px-4">
              <legend className={`flex w-full items-center justify-between gap-2 ${SECTION_TITLE}`}>
                Agregar extras
                <span className="text-[11px] font-bold tracking-wide text-ink-muted">Opcional</span>
              </legend>
              <p className="text-[13px] text-ink-muted">Acompaña tu plato con complementos</p>
              <div className="mt-3.5 flex flex-col gap-2.5">
                {dish.dish_extras.map((e) => (
                  <label key={e.id} className="flex min-h-12 cursor-pointer items-center justify-between gap-3 rounded-xl bg-bg p-3.5 has-focus-visible:ring-3 has-focus-visible:ring-ring/50">
                    <span className="flex items-center gap-3">
                      <input type="checkbox" checked={extraIds.includes(e.id)} onChange={() => toggle(extraIds, setExtraIds, e.id)}
                        className="size-5 accent-brand-strong" />
                      <span className="text-[15px] font-semibold text-ink">{e.name}</span>
                    </span>
                    <span className="text-[13px] font-semibold text-brand-strong">+{formatBs(e.price_cents)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {/* F0.3 "alergia por plato": sin diseño en Stitch; usa los chips de "Quitar ingredientes". */}
        <hr className="mx-4 my-6 border-border" />
        <fieldset className="px-4">
          <legend className={SECTION_TITLE}>¿Tienes alguna alergia?</legend>
          <div className="mt-3.5 flex flex-wrap gap-2">
            {allergens.map((a) => {
              const on = codes.includes(a.code);
              return (
                <label key={a.code} className={`${chip} ${on ? "border-brand-strong bg-brand/10 text-ink" : "border-border bg-surface text-ink-muted"}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(codes, setCodes, a.code)} className="sr-only" />
                  {on && <Check aria-hidden="true" className="size-4 text-brand-strong" />}
                  {a.name}
                </label>
              );
            })}
            <label className={`${chip} ${otherAllergy ? "border-brand-strong bg-brand/10 text-ink" : "border-border bg-surface text-ink-muted"}`}>
              <input type="checkbox" checked={otherAllergy} className="sr-only"
                onChange={() => { setOtherAllergy(!otherAllergy); if (!otherAllergy) allergyNoteRef.current?.focus(); }} />
              {otherAllergy && <Check aria-hidden="true" className="size-4 text-brand-strong" />}
              Otros
            </label>
          </div>
          {conflicts.length > 0 && (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-card border border-brand-strong bg-brand/5 p-3 text-sm font-semibold text-ink">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-strong" />
              Este plato contiene {conflicts.join(", ")}, que marcaste como alergia. Cocina lo verá en tu pedido.
            </p>
          )}
          <label className="mt-4 flex flex-col gap-2">
            <span className="flex items-center justify-between text-[15px] font-semibold text-ink">
              {otherAllergy
                ? <span>Especifica tu alergia <span className="text-[13px] font-bold text-brand-strong">(obligatorio)</span></span>
                : "Cuéntanos más sobre tu alergia"}
              <span className="text-[13px] font-normal text-ink-muted">{allergyNote.length}/{MAX_TEXT}</span>
            </span>
            <textarea ref={allergyNoteRef} value={allergyNote} maxLength={MAX_TEXT} onChange={(e) => setAllergyNote(e.target.value)}
              required={otherAllergy} placeholder={otherAllergy ? "Ej.: kiwi, mostaza…" : undefined}
              aria-invalid={allergyNote.length > MAX_TEXT || (otherAllergy && !!error && !allergyNote.trim())}
              className={textarea} rows={2} />
          </label>
        </fieldset>

        <hr className="mx-4 my-6 border-border" />
        <div className="px-4">
          <label className="flex flex-col gap-2">
            <span className={`flex items-center justify-between ${SECTION_TITLE}`}>
              Instrucciones especiales
              <span className="text-[13px] font-normal text-ink-muted">{notes.length}/{MAX_TEXT}</span>
            </span>
            <textarea value={notes} maxLength={MAX_TEXT} onChange={(e) => setNotes(e.target.value)} aria-invalid={notes.length > MAX_TEXT}
              className={textarea} rows={3} placeholder="Ej.: sin picante, salsa aparte…" />
          </label>
          <p className="mt-1.5 flex items-center gap-1 text-[11px] font-bold tracking-wide text-ink-muted">
            <Info aria-hidden="true" className="size-3.5 shrink-0" />
            El personal de cocina revisará tus notas antes de preparar el plato.
          </p>
        </div>

        <div className="flex flex-col gap-2 px-4 pt-4">
          {!canOrder && <p role="status" className="font-semibold text-ink">{NOT_ORDERING_NOTICE}</p>}
        </div>
      </div>
    </Sheet>
  );
}
