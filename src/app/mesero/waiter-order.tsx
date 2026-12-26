"use client";

import { Ban, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useState } from "react";

import { type Dish, Detail, loadMenu, type MenuData, type PickedItem } from "@/app/m/[token]/menu";
import { CARD, ScreenHeader } from "@/app/m/[token]/ui";
import { Screen } from "@/components/motion/screen";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SkeletonList } from "@/components/ui/skeleton";
import { clearOrderKey, getOrderKey } from "@/lib/cart";
import { getErrorMessage } from "@/lib/errors";
import {
  ALL_CATEGORIES, ALL_CATEGORIES_LABEL, type Availability, availabilityMap, dishesForTab, EMPTY_CATEGORY, fromPriceCents, isSoldOut,
} from "@/lib/menu";
import { formatBs } from "@/lib/money";
import { LIST_ITEM } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

import { CANCEL, DANGER, DIALOG } from "./styles";

const RETRY_MSG = "Falló la conexión y el pedido pudo llegar a cocina. Reintentar con los mismos platos no lo duplica; si los cambias, revisa antes la mesa.";

/** "Agregar pedido" (F5.3): el mismo menú y detalle del comensal; el carrito vive aquí y va directo a cocina. */
export function WaiterOrder({ localId, sessionId, tableNumber, onClose, onSent }: {
  localId: string; sessionId: string; tableNumber: number; onClose: () => void; onSent: (msg: string) => void;
}) {
  const [menu, setMenu] = useState<MenuData | null>(null);
  const [avail, setAvail] = useState<Map<string, Availability>>(new Map());
  const [loadError, setLoadError] = useState(false);
  const [tab, setTab] = useState<string>(ALL_CATEGORIES);
  const [open, setOpen] = useState<Dish | null>(null);
  const [picked, setPicked] = useState<PickedItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false); // volver con platos elegidos pide confirmar
  const [uncertain, setUncertain] = useState(false); // un envío sin respuesta pudo llegar, aunque después cambien los platos
  const back = () => {
    if (busy) return;
    if (picked.length || uncertain) setLeaving(true);
    else onClose();
  };

  useEffect(() => {
    void Promise.all([loadMenu(localId), callRpc<Availability[]>("menu_availability", { p_local: localId })])
      .then(([m, a]) => {
        setMenu(m);
        if (a.ok) setAvail(availabilityMap(a.data ?? []));
      })
      .catch(() => setLoadError(true));
  }, [localId]);

  // D19: una clave por intención; se reusa en los reintentos (1, 2 y 4 s) ante red o 5xx, y al tocar "Reintentar".
  async function submit() {
    setBusy(true);
    setError("");
    const scope = `mesero-${sessionId}`;
    const key = getOrderKey(sessionStorage, scope, JSON.stringify(picked));
    // label y unit_price_cents se ignoran en el servidor: el precio se vuelve a calcular con el catálogo.
    const send = () => callRpc("staff_submit_order", { p_session: sessionId, p_items: picked, p_idempotency_key: key });
    let res = await send();
    for (let wait = 1000; !res.ok && res.retryable && wait <= 4000; wait *= 2) {
      await new Promise((r) => setTimeout(r, wait));
      res = await send();
    }
    setBusy(false);
    if (res.ok) {
      clearOrderKey(sessionStorage, scope);
      return onSent("¡Enviado a cocina!");
    }
    // Un error de negocio no se reintenta: la próxima intención usa otra clave.
    if (!res.retryable) clearOrderKey(sessionStorage, scope);
    else setUncertain(true);
    setError(res.retryable ? RETRY_MSG : getErrorMessage(res.code));
    if (res.code !== "insufficient_availability") return;
    // Se vuelve a leer para señalar cuál de los platos elegidos ya no alcanza.
    const fresh = await callRpc<Availability[]>("menu_availability", { p_local: localId });
    if (fresh.ok) setAvail(availabilityMap(fresh.data ?? []));
  }

  function shortage(dishId: string): string | null {
    if (isSoldOut(avail, dishId)) return "Agotado: quítalo";
    const left = avail.get(dishId)?.remaining ?? null;
    const asked = picked.reduce((n, i) => (i.dish_id === dishId ? n + i.qty : n), 0);
    return left !== null && asked > left ? `Solo ${left === 1 ? "queda 1" : `quedan ${left}`}` : null;
  }

  const total = picked.reduce((s, i) => s + i.unit_price_cents * i.qty, 0);
  const imageUrl = (p: string | null) =>
    (p ? createBrowserSupabaseClient().storage.from("dish-images").getPublicUrl(p).data.publicUrl : null);
  const dishes = menu ? dishesForTab(menu.dishes, menu.categories.map((c) => c.id), tab) : [];

  return (
    <>
    <Screen label={`Agregar pedido, mesa ${tableNumber}`} onClose={back} footer={
      <div className="border-t border-border bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-md flex-col gap-2">
          {error && <p role="alert" className="font-semibold text-brand-strong">{error}</p>}
          <Button className="h-[52px] w-full gap-2 rounded-xl text-base font-semibold" disabled={busy || !picked.length} onClick={() => void submit()}>
            <UtensilsCrossed aria-hidden="true" className="size-5" />
            {busy ? "Enviando…" : error === RETRY_MSG ? "Reintentar" : `Enviar a cocina${picked.length ? ` · ${formatBs(total)}` : ""}`}
          </Button>
        </div>
      </div>
    }>
      <ScreenHeader title="Agregar pedido" tableNumber={tableNumber} onBack={back} backLabel="Volver a la mesa">
        {menu && menu.categories.length > 0 && (
          <div role="tablist" aria-label="Categorías" className="mx-auto flex max-w-md gap-2 overflow-x-auto px-4 pb-2">
            {[{ id: ALL_CATEGORIES, name: ALL_CATEGORIES_LABEL }, ...menu.categories].map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={tab === c.id} onClick={() => setTab(c.id)}
                className={`min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors duration-100 motion-reduce:transition-none ${
                  tab === c.id ? "border-brand-strong bg-brand-strong text-white" : "border-border bg-surface text-ink-muted"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}
      </ScreenHeader>

      <div className="mx-auto flex max-w-md min-w-0 flex-col gap-3 px-4 pt-3 pb-6">
        {loadError && <p role="alert" className="font-semibold text-brand-strong">No pudimos cargar el menú.</p>}
        {!menu && !loadError && <SkeletonList label="Cargando menú…" rows={4} itemClassName="h-[74px]" />}

        {picked.length > 0 && (
          <ul aria-label="Pedido" className="flex flex-col gap-2">
            {picked.map((i, n) => (
              <m.li key={n} variants={LIST_ITEM} initial="initial" animate="animate" className={`${CARD} flex min-w-0 items-center justify-between gap-2 p-3`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-ink">{i.qty} × {i.label}</span>
                  <span className="block text-sm text-ink-muted">{formatBs(i.unit_price_cents * i.qty)}</span>
                  {shortage(i.dish_id) && (
                    <span className="flex items-center gap-1 text-sm font-semibold text-brand-strong"><Ban aria-hidden="true" className="size-4 shrink-0" />{shortage(i.dish_id)}</span>
                  )}
                </span>
                <button type="button" aria-label={`Quitar ${i.label}`} disabled={busy}
                  onClick={() => setPicked(picked.filter((_, k) => k !== n))}
                  className="flex size-12 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-brand-strong">
                  <Trash2 aria-hidden="true" className="size-5" />
                </button>
              </m.li>
            ))}
          </ul>
        )}

        {menu && !dishes.length && <p className="py-6 text-center text-ink-muted">{EMPTY_CATEGORY}</p>}
        <ul className="flex flex-col gap-2">
          {dishes.map((d) => {
            const out = isSoldOut(avail, d.id);
            const from = fromPriceCents(d.dish_portions);
            return (
              <li key={d.id} className={`${CARD} flex min-w-0 items-center justify-between gap-3 p-3`}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-ink">{d.name}</span>
                  {out
                    ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-ink-muted"><Ban aria-hidden="true" className="size-4" />Agotado</span>
                    : from !== null && <span className="block text-sm text-ink-muted">{d.dish_portions.length > 1 && "desde "}{formatBs(from)}</span>}
                </span>
                <button type="button" disabled={out || busy} aria-label={`Agregar ${d.name}`} onClick={() => setOpen(d)}
                  className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white disabled:bg-ink-muted">
                  <Plus aria-hidden="true" className="size-5" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent showCloseButton={false} className={DIALOG}>
          <DialogTitle className="text-xl font-black text-ink">¿Descartar el pedido?</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">
            {uncertain ? "Falló la conexión y el pedido pudo llegar a cocina. Revisa la mesa antes de repetirlo."
              : `${picked.length === 1 ? "El plato elegido no se envió" : `Los ${picked.length} platos elegidos no se enviaron`} a cocina.`}
          </DialogDescription>
          <div className="grid grid-cols-2 gap-3">
            <DialogClose className={CANCEL}>Seguir</DialogClose>
            <button type="button" onClick={onClose} className={DANGER}>Descartar</button>
          </div>
        </DialogContent>
      </Dialog>
    </Screen>

    <AnimatePresence>
        {open && menu && (
          <Detail key={open.id} dish={open} sessionId={sessionId} allergens={menu.allergens} remaining={avail.get(open.id)?.remaining ?? null}
            canOrder imageUrl={imageUrl(open.image_path)} onClose={() => setOpen(null)} onAdd={() => setOpen(null)}
            onPick={(item) => { setPicked([...picked, item]); setOpen(null); }} />
        )}
      </AnimatePresence>
    </>
  );
}
