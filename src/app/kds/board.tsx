"use client";

import { AlarmClock, Ban, BellRing, CircleCheck, Clock, CookingPot, Flame, MessageSquare, Plus, Timer, TriangleAlert, Undo2, WifiOff } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { SignOutButton } from "@/components/sign-out-button";
import { OfflineBanner } from "@/components/offline-banner";
import { ITEM_STATES } from "@/components/state-badge";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import {
  allergyText, canUndo, formatElapsed, groupKdsColumns, KDS_COLUMNS, type KdsCard, type KdsItem, type KdsState, pageStarts, UNDO_MS, waitingLabel,
} from "@/lib/kds";
import { callRpc } from "@/lib/rpc";
import { watchResync } from "@/lib/resync";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });

/** Ítems del KDS en vivo por `local:<id>:kds`. Lo reutiliza el modo TV (F4.3). */
export function useKdsItems(localId: string) {
  const [items, setItems] = useState<KdsItem[]>([]);
  const [error, setError] = useState(false);
  const [channelStatus, setChannelStatus] = useState<string>();
  const seq = useRef(0);

  const refetch = useCallback(async () => {
    const n = ++seq.current;
    const r = await callRpc<KdsItem[]>("kds_items", { p_local: localId });
    if (n !== seq.current) return; // una respuesta vieja no pisa a una más nueva
    setError(!r.ok);
    if (r.ok) setItems(r.data ?? []);
  }, [localId]);

  // Reintenta solo mientras haya error y al volver la red/pestaña.
  useEffect(() => watchResync(error, () => void refetch()), [error, refetch]);
  // Respaldo del plan (§riesgos): un aviso perdido no deja un pedido fuera de una pantalla que nadie toca (modo TV).
  useEffect(() => {
    const timer = setInterval(() => void refetch(), 30_000);
    return () => clearInterval(timer);
  }, [refetch]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`local:${localId}:kds`, { config: { private: true } });
    let burst: ReturnType<typeof setTimeout> | undefined;
    const listen = () => {
      void refetch(); // también al montar si el canal tarda o falla
      // Un pedido de 20 unidades son 20 avisos: se agrupan en una sola lectura.
      channel.on("broadcast", { event: "change" }, () => { clearTimeout(burst); burst = setTimeout(() => void refetch(), 300); })
        // SUBSCRIBED llega al montar y en cada reconexión: recupera los avisos perdidos.
        .subscribe((status) => { setChannelStatus(status); if (status === "SUBSCRIBED") void refetch(); });
    };
    client.realtime.setAuth().then(listen, listen);
    return () => { clearTimeout(burst); void client.removeChannel(channel); };
  }, [localId, refetch]);

  return { items, error, channelStatus, refetch };
}

/** Reloj local: repinta los contadores cada segundo (0 hasta montar, para no desfasar la hidratación). */
export function useNow() {
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1_000);
    return () => { clearTimeout(first); clearInterval(timer); };
  }, []);
  return now;
}

type Undo = { itemId: string; to: KdsState; text: string; at: number };

// Fuera del componente: se llama solo desde manejadores de eventos, nunca al renderizar.
const undoFor = (item: KdsItem, title: string): Undo =>
  ({ itemId: item.id, to: item.state, text: `${item.dish_name} · Mesa ${item.table_number} pasó a ${title}`, at: Date.now() });

/** `tv` (F4.3, `/kds?modo=tv`): mismos datos en vivo, sin ningún control en el DOM y con letra ≥28 px vía `tv:`. */
export function KdsBoard({ localId, tv = false }: { localId: string; tv?: boolean }) {
  const { items, error, channelStatus, refetch } = useKdsItems(localId);
  const now = useNow();
  const [busy, setBusy] = useState<string | null>(null);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // El ítem se conserva al cerrar para que el texto no cambie durante la animación de salida.
  const [rejecting, setRejecting] = useState<KdsItem | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const rejectTrigger = useRef<HTMLElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const columns = groupKdsColumns(items);

  // Un error de acción (p. ej. otro equipo ya movió el ítem) se lee y se va; el de conexión queda hasta reconectar.
  useEffect(() => {
    if (!failure) return;
    const timer = setTimeout(() => setFailure(null), 6000);
    return () => clearTimeout(timer);
  }, [failure]);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), Math.max(0, UNDO_MS - (Date.now() - undo.at)));
    return () => clearTimeout(timer);
  }, [undo]);

  async function run(itemId: string, rpc: string, args: Record<string, unknown>): Promise<boolean> {
    setBusy(itemId);
    setFailure(null);
    const r = await callRpc<{ changed?: boolean }>(rpc, { p_item: itemId, ...args });
    setBusy(null);
    if (!r.ok) setFailure(getErrorMessage(r.code));
    void refetch();
    return r.ok && r.data?.changed !== false;
  }

  async function move(item: KdsItem, to: KdsState, title: string) {
    if (await run(item.id, "set_item_state", { p_to: to })) {
      setUndo(undoFor(item, title));
    }
  }

  async function revert() {
    if (!undo || !canUndo(undo, Date.now())) return;
    setUndo(null);
    await run(undo.itemId, "set_item_state", { p_to: undo.to });
  }

  function askReject(item: KdsItem, trigger: HTMLElement) {
    rejectTrigger.current = trigger;
    setRejecting(item);
    setConfirmOpen(true);
  }

  async function reject() {
    if (!rejecting) return;
    setConfirmOpen(false);
    if (undo?.itemId === rejecting.id) setUndo(null);
    await run(rejecting.id, "reject_item_allergen", {});
  }

  return (
    <div data-tv={tv || undefined} className="contents">
      <div className="fixed inset-x-0 top-0 z-30 flex justify-center p-2 empty:hidden">
        <OfflineBanner channelStatus={channelStatus} />
      </div>
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-surface px-4 shadow-sm tv:h-24 tv:px-6">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-lg bg-brand-strong text-surface tv:size-16">
            <CookingPot aria-hidden="true" className="size-7 tv:size-9" />
          </span>
          <span className="text-[22px] leading-none font-black tracking-tight text-ink tv:text-4xl">Sirvo</span>
          <span className="rounded-lg border border-border bg-bg px-2.5 py-1 text-sm font-extrabold tracking-wider text-ink uppercase tv:text-3xl">Cocina</span>
        </div>
        <div className="flex items-center gap-2">
          {now > 0 && (
            <span className="flex items-center gap-1.5 rounded-lg border border-border bg-bg px-3 py-1 text-[26px] font-black text-ink tabular-nums tv:text-5xl">
              <Clock aria-hidden="true" className="size-5 text-ink-muted tv:size-10" />
              {new Date(now).toLocaleTimeString("es-BO", { hour12: false })}
            </span>
          )}
          {/* El modo TV no lleva controles (F4.3). */}
          {!tv && <SignOutButton to="/ingresar" label="Salir" />}
        </div>
      </header>

      {(error || failure) && (
        <p role="alert" className="mx-3 mt-3 flex items-center gap-2 rounded-card border border-brand-strong bg-surface p-3 text-sm font-semibold text-ink tv:text-3xl">
          {failure
            ? <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-brand-strong tv:size-8" />
            : <WifiOff aria-hidden="true" className="size-5 shrink-0 text-brand-strong tv:size-8" />}
          {failure ?? "No pudimos actualizar los pedidos. Reintentando…"}
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-3 gap-3 p-3">
        {KDS_COLUMNS.map((col) => {
          const Icon = ITEM_STATES[col.state].icon;
          const cards = columns[col.state];
          const count = cards.reduce((n, c) => n + c.items.length, 0);
          const action = col.action;
          const next = action && KDS_COLUMNS.find((c) => c.state === action.to)!.title;
          return (
            <section key={col.state} aria-labelledby={`kds-${col.state}`}
              className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-bg">
              <div className="flex shrink-0 items-center justify-between border-b border-border bg-surface p-3">
                <h2 id={`kds-${col.state}`} className="flex items-center gap-2 text-base font-black tracking-wide text-ink uppercase tv:text-3xl">
                  <Icon aria-hidden="true" className="size-5 tv:size-8" />{col.title}
                </h2>
                <p className="flex items-center gap-2 text-xs font-bold text-ink-muted tv:text-3xl">
                  {count === 1 ? "Plato" : "Platos"}
                  <span className={`flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-sm font-black tv:h-12 tv:min-w-12 tv:px-3 tv:text-3xl ${COUNT_TONES[col.state]}`}>
                    {count}
                  </span>
                </p>
              </div>
              {tv ? (
                <TvPagedList cards={cards} render={(card) => <OrderCard card={card} now={now} busy={busy} />} />
              ) : (
                // Interactivo: la columna se desplaza con teclado.
                <div tabIndex={0} role="region" aria-label={`Pedidos en ${col.title}`}
                  className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 outline-none focus-visible:ring-3 focus-visible:ring-brand/40 focus-visible:ring-inset">
                  {!cards.length && <p className="py-8 text-center text-ink-muted">Sin pedidos</p>}
                  {cards.map((card) => (
                    <OrderCard key={card.orderId} card={card} now={now} busy={busy} actionLabel={action?.label}
                      onAction={action ? (i) => void move(i, action.to, next!) : undefined}
                      onReject={askReject} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent showCloseButton={false} initialFocus={cancelRef} finalFocus={rejectTrigger}
          className="max-w-md gap-0 overflow-hidden rounded-card border border-border bg-surface p-0 text-ink ring-0 sm:max-w-md">
          <div className="flex gap-4 p-6">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full border border-border bg-bg text-brand-strong">
              <TriangleAlert aria-hidden="true" className="size-6" />
            </span>
            <div className="grid gap-2">
              <DialogTitle className="text-xl leading-tight font-black text-ink">¿Rechazar {rejecting?.dish_name}?</DialogTitle>
              <DialogDescription className="text-base text-ink-muted">
                Mesa {rejecting?.table_number} · Se avisará al mesero que no se puede sin alérgeno.
              </DialogDescription>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-border bg-bg p-4">
            <DialogClose ref={cancelRef}
              className="min-h-14 rounded-xl border border-border bg-surface text-lg font-bold text-ink outline-none focus-visible:ring-3 focus-visible:ring-brand/40">
              Cancelar
            </DialogClose>
            <button type="button" onClick={() => void reject()}
              className="min-h-14 rounded-xl bg-brand-strong text-lg font-black text-surface outline-none focus-visible:ring-3 focus-visible:ring-brand/40">
              Rechazar plato
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* En el flujo, debajo de las columnas: flotando tapaba los botones "Listo" que se tocan justo entonces. */}
      {undo && (
        <div role="status" className="mx-3 mb-3 flex shrink-0 items-center justify-between gap-4 self-center rounded-card border border-border bg-ink py-2 pr-2 pl-4 text-surface">
          <span className="text-base font-semibold">{undo.text}</span>
          <button type="button" onClick={() => void revert()}
            className="flex min-h-12 items-center gap-2 rounded-lg bg-surface px-4 text-base font-bold text-ink">
            <Undo2 aria-hidden="true" className="size-5" />Deshacer
          </button>
        </div>
      )}
    </div>
  );
}

const FRESH_MS = 60_000;

const COUNT_TONES: Record<KdsState, string> = {
  nuevo: "bg-brand-strong text-surface", preparando: "bg-gold text-ink", listo: "bg-success text-surface",
};

const TV_PAGE_MS = 8_000;

/** TV (F4.3): sin scroll ni controles. Si las tarjetas no entran, muestra solo tarjetas completas y pasa de página cada 8 s. */
function TvPagedList({ cards, render }: { cards: KdsCard[]; render: (card: KdsCard) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [starts, setStarts] = useState([0]);
  const [page, setPage] = useState(0);
  const current = Math.min(page, starts.length - 1);
  const ids = cards.map((c) => c.orderId).join();

  // Mide al cambiar las tarjetas y cuando cambia el tamaño de la columna o de una tarjeta.
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const style = getComputedStyle(el);
      const height = el.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const kids = [...el.children] as HTMLElement[];
      const next = pageStarts(kids.map((k) => [k.offsetTop, k.offsetTop + k.offsetHeight]), height);
      setStarts((prev) => (prev.join() === next.join() ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const kid of el.children) observer.observe(kid);
    return () => observer.disconnect();
  }, [ids]);

  useEffect(() => {
    if (starts.length < 2) return;
    const timer = setInterval(() => setPage((p) => (p + 1) % starts.length), TV_PAGE_MS);
    return () => clearInterval(timer);
  }, [starts.length]);

  // La lista no tiene scroll visible: se corre por código hasta la primera tarjeta de la página.
  useLayoutEffect(() => {
    const el = ref.current!;
    const first = el.children[starts[current]] as HTMLElement | undefined;
    el.scrollTop = first ? first.offsetTop - parseFloat(getComputedStyle(el).paddingTop) : 0;
  }, [starts, current]);

  const end = starts[current + 1] ?? cards.length;
  return (
    <>
      <div ref={ref} className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3">
        {!cards.length && <p className="py-8 text-center text-3xl text-ink-muted">Sin pedidos</p>}
        {cards.map((card, i) => {
          const shown = i >= starts[current] && i < end;
          return (
            <div key={card.orderId} className={shown ? undefined : "invisible"} aria-hidden={shown ? undefined : true}>
              {render(card)}
            </div>
          );
        })}
      </div>
      {starts.length > 1 && (
        <p className="flex shrink-0 items-center justify-center gap-3 border-t border-border bg-surface py-2 text-3xl font-black text-ink tabular-nums">
          <span className="sr-only">Página </span>{current + 1} / {starts.length}
        </p>
      )}
    </>
  );
}

function OrderCard({ card, now, busy, onAction, actionLabel, onReject }: {
  card: KdsCard; now: number; busy: string | null; actionLabel?: string;
  // Sin onAction/onReject (modo TV) no se renderiza ningún botón: solo lectura en el DOM, no solo oculto.
  onAction?: (item: KdsItem) => void; onReject?: (item: KdsItem, trigger: HTMLElement) => void;
}) {
  const title = `Mesa ${card.tableNumber} · ${hhmm(card.orderAt)}`;
  const { state } = card.items[0]; // la tarjeta agrupa ítems de una sola columna
  const tone = card.overdue ? "bg-brand-strong text-surface" : state === "nuevo" ? "bg-ink text-surface" : "border-b border-border bg-bg text-ink";
  // Pedido recién llegado: marca visible el primer minuto para quien no estaba mirando la pantalla.
  const fresh = state === "nuevo" && now > 0 && now - Date.parse(card.orderAt) < FRESH_MS;
  return (
    <article aria-label={title}
      className={`shrink-0 overflow-hidden rounded-xl border-2 bg-surface shadow-sm ${card.overdue ? "border-brand-strong" : fresh ? "border-gold ring-4 ring-gold/40" : state === "listo" ? "border-success" : "border-border"}`}>
      <header className={`flex items-center justify-between gap-2 p-3 ${tone}`}>
        <h3 className="flex items-center gap-2.5 text-lg font-black tracking-tight tabular-nums tv:text-4xl">
          <span className="flex items-center gap-1.5 rounded-lg border border-surface/20 bg-ink px-3 py-1.5 text-[26px] leading-none text-surface tv:text-5xl">
            <span className="text-xs font-bold tracking-wider uppercase tv:text-3xl">Mesa</span> <span className="text-gold">{card.tableNumber}</span>
          </span>
          <span className="sr-only"> · </span>{hhmm(card.orderAt)}
        </h3>
        {card.overdue ? (
          <span className="inline-flex items-center gap-1 text-sm font-bold uppercase tabular-nums tv:text-3xl">
            <AlarmClock aria-hidden="true" className="size-4 tv:size-8" />Vencido{now > 0 && ` · ${formatElapsed(card.orderAt, now)}`}
          </span>
        ) : fresh ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-gold px-2.5 py-1 text-base font-black text-ink uppercase tv:text-3xl">
            <BellRing aria-hidden="true" className="size-4 tv:size-8" />Nuevo
          </span>
        ) : state !== "listo" && now > 0 && (
          <span className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-base font-black tabular-nums tv:text-3xl ${state === "nuevo" ? "border-surface/20" : "border-border bg-surface"}`}>
            <Timer aria-hidden="true" className="size-4 tv:size-8" />
            <span className="sr-only">Tiempo desde el pedido: </span>{formatElapsed(card.orderAt, now)}
          </span>
        )}
      </header>
      <ul className="flex flex-col gap-3 p-2 xl:p-3">
        {card.items.map((item) => {
          const allergy = allergyText(item);
          const action = actionLabel && onAction && (
            <button type="button" disabled={busy === item.id} onClick={() => onAction(item)}
              className={`flex min-h-14 items-center justify-center gap-2 rounded-lg font-black text-surface disabled:opacity-50 ${state === "nuevo" ? "w-full bg-brand-strong text-lg" : "shrink-0 bg-success px-3 text-base xl:px-4"}`}>
              {state === "nuevo" ? <Flame aria-hidden="true" className="size-5" /> : <CircleCheck aria-hidden="true" className="size-5 max-xl:hidden" />}
              {actionLabel}
            </button>
          );
          return (
            <li key={item.id} className="flex flex-col gap-2.5 rounded-lg border border-border bg-bg p-2.5 xl:p-3">
              <div className="flex items-center justify-between gap-2 xl:gap-3">
                <div className="flex min-w-0 items-baseline gap-2 text-lg leading-snug font-black text-ink tv:text-4xl tv:leading-snug">
                  {/* D7: cada unidad es una fila, así que la cantidad siempre es 1. */}
                  <span className="shrink-0 text-[22px] leading-none tv:text-4xl">1×</span>
                  <p className="min-w-0 break-words">{item.dish_name}<span className="font-medium text-ink-muted"> ·{"\u00a0"}{item.portion_name}</span></p>
                </div>
                {state === "preparando" && action}
                {state === "listo" && <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-success tv:size-10" />}
              </div>
              {allergy && (
                <p className="flex items-center gap-2 rounded-lg border-2 border-brand-strong bg-brand-strong/5 px-3 py-2 text-sm font-black text-brand-strong tv:text-3xl">
                  <TriangleAlert aria-hidden="true" className="size-6 shrink-0 tv:size-8" />{allergy}
                </p>
              )}
              {item.removed_ingredients.length + item.extras.length > 0 && (
                <ul className="flex flex-wrap gap-2">
                  {item.removed_ingredients.map((name) => (
                    <li key={`sin-${name}`} className="flex items-center gap-1 rounded-md border border-gold bg-gold/20 px-2.5 py-1 text-sm font-black text-ink uppercase tv:text-3xl">
                      <Ban aria-hidden="true" className="size-4 shrink-0 tv:size-7" />Sin {name}
                    </li>
                  ))}
                  {item.extras.map(({ name }) => (
                    <li key={`extra-${name}`} className="flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-sm font-bold text-ink tv:text-3xl">
                      <Plus aria-hidden="true" className="size-4 shrink-0 tv:size-7" />{name}
                    </li>
                  ))}
                </ul>
              )}
              {/* La nota del comensal se lee a distancia, como los cambios del plato. */}
              {item.notes && (
                <p className="flex items-start gap-1.5 text-base font-bold text-ink tv:text-3xl">
                  <MessageSquare aria-hidden="true" className="mt-0.5 size-4 shrink-0 tv:size-8" />Nota: {item.notes}
                </p>
              )}
              {state === "nuevo" && action}
              {/* Solo Listos espera retiro; en TV no hay botón y Nuevos/Preparando no muestran este texto. */}
              {state === "listo" && (
                <p className={`flex items-center gap-2 text-base font-bold tabular-nums tv:text-3xl ${item.ready_overdue ? "text-brand-strong" : "text-ink"}`}>
                  {item.ready_overdue ? <AlarmClock aria-hidden="true" className="size-5 tv:size-8" /> : <Timer aria-hidden="true" className="size-5 tv:size-8" />}
                  {now > 0 ? waitingLabel(item, now) : "Esperando retiro"}
                </p>
              )}
              {onReject && allergy && state !== "listo" && (
                <button type="button" disabled={busy === item.id} onClick={(e) => onReject(item, e.currentTarget)}
                  className="min-h-12 w-full rounded-lg border border-brand-strong bg-surface text-base font-bold text-brand-strong disabled:opacity-50">
                  No se puede sin alérgeno
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}
