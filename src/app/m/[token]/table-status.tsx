"use client";

import { Banknote, Check, ChevronDown, CircleCheck, CirclePlus, Clock, Hourglass, ReceiptText, WifiOff } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Flash, Pop } from "@/components/motion/pop";
import { Screen } from "@/components/motion/screen";
import { ITEM_STATES } from "@/components/state-badge";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { formatBs } from "@/lib/money";
import {
  groupByOrder, groupLines, itemStatusLabel, liveTotalCents, orderProgress, PROGRESS_STEPS, type ProgressItem, type StatusItem,
  type StatusOrder, TABLE_CLOSED_MSG,
} from "@/lib/table-status";
import { watchResync } from "@/lib/resync";
import { createBrowserSupabaseClient, hasBrowserSession } from "@/lib/supabase/browser";

import { CallWaiter } from "./call-waiter";
import { CARD, ScreenHeader } from "./ui";

/** Color del estado de cada ítem; siempre acompaña a su icono y su texto. */
const STATE_TEXT: Partial<Record<StatusItem["state"], string>> = {
  preparando: "text-brand-strong", listo: "text-success", entregado: "text-success",
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** Etiqueta corta del pedido completo, para el selector y el chip. */
function orderLabel(order: StatusOrder, progress: ReturnType<typeof orderProgress>) {
  if (!progress) return "Anulado";
  if (order.status === "pending_confirmation") return "Por confirmar";
  return itemStatusLabel({ state: PROGRESS_STEPS[progress.step], void_reason: null });
}

/** "Estado del pedido": un pedido de la mesa a la vez, con su avance y sus ítems en vivo (F3.5). */
export function TableStatus({ sessionId, tableNumber, onClose, onAccount }: {
  sessionId: string; tableNumber: number; onClose: () => void; onAccount: () => void;
}) {
  const [orders, setOrders] = useState<StatusOrder[]>([]);
  const [items, setItems] = useState<ProgressItem[]>([]);
  const [picked, setPicked] = useState<string | null>(null); // pedido elegido en el selector
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false); // evita pintar «sin pedidos» antes de la primera lectura

  // RLS deja leer al dispositivo solo los pedidos y la sesión de su mesa.
  const refetch = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    try {
      // Sin sesión el layout vuelve a ingresar y a unirse a la mesa; mientras tanto no se lee como `anon`.
      if (!(await hasBrowserSession(client))) { console.warn("[table-status] no session"); return setError(true); }
      const [o, i, s] = await Promise.all([
        client.from("orders").select("id, status, created_at").eq("session_id", sessionId).order("created_at"),
        client.from("order_items").select("id, order_id, dish_name, portion_name, state, void_reason, created_at, unit_price_cents, preparing_at, ready_at, delivered_at")
          .eq("session_id", sessionId).order("created_at"),
        client.from("table_sessions").select("status").eq("id", sessionId).maybeSingle(),
      ]);
      const failed = o.error ?? i.error ?? s.error;
      if (failed) { console.warn("[table-status] refetch failed", failed.code ?? "unknown"); return setError(true); }
      setError(false);
      setLoaded(true);
      setOrders((o.data ?? []) as StatusOrder[]);
      setItems((i.data ?? []) as ProgressItem[]);
      setClosed(s.data?.status === "closed");
    } catch {
      console.warn("[table-status] refetch threw");
      setError(true);
    }
  }, [sessionId]);

  // Reintenta solo mientras haya error y al volver la red/pestaña: no hace falta recargar la página.
  useEffect(() => watchResync(error, () => void refetch()), [error, refetch]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } });
    const listen = () => {
      void refetch(); // también al montar si el canal tarda o falla
      channel.on("broadcast", { event: "change" }, () => void refetch())
        // SUBSCRIBED llega al montar y en cada reconexión: recupera los avisos perdidos.
        .subscribe((status) => { if (status === "SUBSCRIBED") void refetch(); });
    };
    client.realtime.setAuth().then(listen, () => { console.warn("[table-status] realtime auth failed"); listen(); });
    return () => void client.removeChannel(channel);
  }, [sessionId, refetch]);

  const groups = groupByOrder(orders, items).map((g, n) => {
    const progress = orderProgress(g.order, g.items);
    return { ...g, name: `Pedido ${n + 1}`, progress, label: orderLabel(g.order, progress) };
  });
  // Sin elección se muestra el pedido en curso más antiguo; si todos terminaron, el último.
  const current = groups.find((g) => g.order.id === picked) ?? groups.find((g) => g.progress && g.progress.step < 3) ?? groups.at(-1);
  // Stitch "Estado del Pedido – Mesa 5". Sin "tiempo estimado" ni promoción: no existen esos datos.
  return (
    <Screen label="Estado del pedido">
      <ScreenHeader title="Estado del pedido" tableNumber={tableNumber} onBack={onClose} />
      <div className="mx-auto flex max-w-md flex-col gap-4 px-4 pt-4 pb-8">
        {closed && (
          <p role="status" className={`${CARD} flex items-center gap-2 p-4 text-lg font-semibold text-ink`}>
            <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-success" />{TABLE_CLOSED_MSG}
          </p>
        )}
        {error && (
          <p role="alert" className={`${CARD} flex items-center gap-2 p-3 text-sm font-semibold text-ink`}>
            <WifiOff aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />No pudimos actualizar el estado. Reintentando al reconectar.
          </p>
        )}
        {!loaded && !error && <SkeletonList label="Cargando el pedido…" rows={2} itemClassName="h-[164px]" />}
        {loaded && !groups.length && <p className="py-8 text-center text-ink-muted">Aún no hay pedidos en la mesa.</p>}
        {current && (
          <>
            <ActiveOrder key={current.order.id} {...current} />
            {groups.length > 1 && (
              <div role="group" aria-label="Pedidos de la mesa" className="flex gap-1 overflow-x-auto rounded-card bg-border/60 p-1">
                {groups.map((g) => (
                  <button key={g.order.id} type="button" aria-pressed={g === current} onClick={() => setPicked(g.order.id)}
                    className="flex min-h-12 flex-1 items-center justify-center gap-1 rounded-xl px-2 text-xs whitespace-nowrap text-ink outline-none focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-surface">
                    <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dotClass(g)}`} />
                    <span className="font-bold">{g.name}</span>· {g.label}
                  </button>
                ))}
              </div>
            )}
            {current.progress && <Progress key={`p-${current.order.id}`} order={current.order} progress={current.progress} />}
            <OrderDetail key={`d-${current.order.id}`} name={current.name} items={current.items} count={current.progress?.total ?? 0}
              tableTotal={liveTotalCents(groups.flatMap((g) => g.items))} showOrderTotal={groups.length > 1} />
          </>
        )}

        <div className="flex items-center gap-3 rounded-card border border-border bg-border/50 p-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface text-ink-muted">
            <Banknote aria-hidden="true" className="size-[19px]" />
          </span>
          <span className="flex flex-col">
            <span className="text-[13px] font-semibold text-ink">Pagas al finalizar</span>
            <span className="text-[13px] text-ink-muted">En efectivo o con QR al momento de retirarte.</span>
          </span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <Button className="h-[52px] w-full gap-2 rounded-xl text-[15px] font-bold" onClick={onClose}>
            <CirclePlus aria-hidden="true" className="size-5" />Agregar más platos
          </Button>
          <Button variant="outline" onClick={onAccount}
            className="h-[52px] w-full gap-2 rounded-xl border-2 border-brand-strong bg-transparent text-[15px] font-bold text-brand-strong hover:bg-brand/10 hover:text-brand-strong">
            <ReceiptText aria-hidden="true" className="size-5" />Pedir la cuenta
          </Button>
          <CallWaiter sessionId={sessionId} className="w-full text-sm text-ink-muted hover:text-ink" />
        </div>
      </div>
    </Screen>
  );
}

type Group = { order: StatusOrder; name: string; label: string; progress: ReturnType<typeof orderProgress> };

function dotClass({ order, progress }: Pick<Group, "order" | "progress">) {
  if (!progress) return "bg-ink-muted";
  if (order.status === "pending_confirmation") return "bg-gold";
  return progress.step === 1 ? "bg-brand" : "bg-success";
}

/** Tarjeta superior: pedido, hora de envío y avance de la entrega. */
function ActiveOrder({ order, name, label, progress }: Group) {
  const pending = order.status === "pending_confirmation" && progress !== null;
  const Icon = pending ? Hourglass : Clock;
  return (
    <section aria-label={name} className={`${CARD} relative flex flex-col gap-3 overflow-hidden p-4`}>
      <Flash trigger={order.status === "sent" ? "sent" : null} />
      <span aria-hidden="true" className="absolute -top-8 -right-8 size-28 rounded-full bg-brand/5" />
      <div className="relative flex items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold tracking-wide text-ink-muted uppercase">{progress && progress.step < 3 ? "Pedido activo" : "Pedido"}</p>
          <h3 className="text-[32px] leading-tight font-bold tracking-tight text-brand">{name}</h3>
        </div>
        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink-muted">
          <Clock aria-hidden="true" className="size-3.5" />{time(order.created_at)}
        </span>
      </div>
      <div className="flex items-center gap-3 rounded-xl bg-bg p-2.5">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-gold/40 text-ink">
          <Icon aria-hidden="true" className="size-5" />
        </span>
        {pending ? (
          <p className="text-sm font-semibold text-ink">Esperando confirmación del mesero</p>
        ) : (
          <>
            <p className="flex min-w-0 flex-1 flex-col">
              <span className="text-[11px] font-semibold tracking-wide text-ink-muted uppercase">Entregados</span>
              <span className="text-lg leading-tight font-bold text-ink">{progress ? `${progress.delivered} de ${progress.total}` : "Ninguno"}</span>
            </p>
            <span className="shrink-0 rounded-full bg-gold/50 px-3 py-1 text-[13px] font-semibold text-ink">{label}</span>
          </>
        )}
      </div>
    </section>
  );
}

/** "Progreso del pedido": los pasos cumplidos llevan check y hora real; el actual, "Ahora". */
function Progress({ order, progress }: { order: StatusOrder; progress: NonNullable<Group["progress"]> }) {
  const pending = order.status === "pending_confirmation";
  return (
    <section aria-label="Progreso del pedido" className={`${CARD} flex flex-col gap-3 p-4`}>
      <h3 className="text-lg font-semibold text-ink">Progreso del pedido</h3>
      <ol className="flex flex-col">
        {PROGRESS_STEPS.map((state, n) => {
          const done = n < progress.step || progress.step === 3;
          const now = n === progress.step && !done;
          const at = progress.times[n];
          const Icon = done ? Check : ITEM_STATES[state].icon;
          return (
            <li key={state} aria-current={now ? "step" : undefined} className="relative flex items-start gap-4 pb-6 last:pb-0">
              {n < PROGRESS_STEPS.length - 1 && (
                <span aria-hidden="true" className={`absolute top-8 bottom-0 left-[15px] w-0.5 ${done ? "bg-success" : "bg-border"}`} />
              )}
              <Pop value={`${done}-${now}`} className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                done ? "bg-success text-surface" : now ? "bg-brand-strong text-surface" : "bg-border/60 text-ink-muted"}`}>
                <Icon aria-hidden="true" className="size-[18px]" />
              </Pop>
              <span className="flex min-h-8 flex-wrap items-center gap-x-2">
                <span className={`text-[15px] font-semibold ${now ? "text-brand-strong" : done ? "text-ink" : "text-ink-muted"}`}>
                  {itemStatusLabel({ state, void_reason: null })}
                </span>
                {at && <span className="text-[13px] text-ink-muted">{time(at)}</span>}
                {now && (
                  <span className="rounded-full bg-brand/10 px-2.5 py-0.5 text-[13px] font-semibold text-brand-strong">
                    {pending ? "Por confirmar" : "Ahora"}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Ítems del pedido con su propio estado (pueden ir a ritmos distintos), precio y totales. */
function OrderDetail({ name, items, count, tableTotal, showOrderTotal }: {
  name: string; items: ProgressItem[]; count: number; tableTotal: number; showOrderTotal: boolean;
}) {
  return (
    <details open className={`${CARD} group px-4 pb-4`}>
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg text-ink-muted">
          <ReceiptText aria-hidden="true" className="size-[18px]" />
        </span>
        <h3 className="text-base font-semibold whitespace-nowrap text-ink">Detalle del pedido</h3>
        <span className="rounded-full bg-border/60 px-2.5 py-0.5 text-[13px] font-semibold whitespace-nowrap text-ink">
          {count} {count === 1 ? "plato" : "platos"}
        </span>
        <ChevronDown aria-hidden="true" className="ml-auto size-5 shrink-0 text-ink-muted group-open:rotate-180" />
      </summary>
      <ul className="flex flex-col gap-3 pt-1">
        {groupLines(items).map(({ item: i, qty }) => {
          const { icon: Icon } = ITEM_STATES[i.state];
          const off = i.state === "anulado" || i.state === "rechazado";
          return (
            <li key={i.id} className="relative flex items-start gap-3 rounded-lg">
              <Flash trigger={i.state} />
              <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md bg-border/60 px-1 text-[13px] font-semibold text-ink">{qty}×</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`text-[15px] font-semibold ${off ? "text-ink-muted line-through" : "text-ink"}`}>{i.dish_name}</span>
                <span className="text-[13px] text-ink-muted">{i.portion_name}</span>
                <span className={`flex items-center gap-1 text-[13px] font-semibold ${STATE_TEXT[i.state] ?? "text-ink-muted"}`}>
                  <Icon aria-hidden="true" className="size-3.5 shrink-0" />{itemStatusLabel(i)}
                </span>
              </span>
              <span className={`shrink-0 text-[15px] font-semibold ${off ? "text-ink-muted line-through" : "text-ink"}`}>{formatBs(i.unit_price_cents * qty)}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex flex-col gap-1 border-t border-border pt-3">
        {showOrderTotal && (
          <p className="flex justify-between gap-2 text-[13px] font-semibold text-ink-muted">
            <span>Total de este pedido ({name})</span><span className="text-ink">{formatBs(liveTotalCents(items))}</span>
          </p>
        )}
        <p className="flex items-baseline justify-between gap-2">
          <span className="text-[15px] font-semibold text-ink">Total de la mesa</span>
          <Pop value={tableTotal} className="text-xl font-bold tracking-tight text-brand">{formatBs(tableTotal)}</Pop>
        </p>
      </div>
    </details>
  );
}
