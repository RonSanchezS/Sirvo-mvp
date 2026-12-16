"use client";

import { Banknote, CircleCheck, CirclePlus, Clock, Hourglass, ReceiptText, WifiOff } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useEffect, useState } from "react";

import { Flash, Pop } from "@/components/motion/pop";
import { Screen } from "@/components/motion/screen";
import { ITEM_STATES } from "@/components/state-badge";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import {
  groupByOrder, itemStatusLabel, type StatusItem, type StatusOrder, TABLE_CLOSED_MSG,
} from "@/lib/table-status";
import { LIST_ITEM, SPRING } from "@/lib/motion";
import { watchResync } from "@/lib/resync";
import { createBrowserSupabaseClient, hasBrowserSession } from "@/lib/supabase/browser";

import { CallWaiter } from "./call-waiter";
import { CARD, ScreenHeader } from "./ui";

/** Círculo del estado, como los pasos de "Progreso del pedido" en Stitch. El texto va siempre al lado. */
const STEP: Partial<Record<StatusItem["state"], { circle: string; label: string }>> = {
  preparando: { circle: "bg-brand-strong text-surface", label: "text-brand-strong" },
  listo: { circle: "bg-success/10 text-success", label: "text-success" },
  entregado: { circle: "bg-success text-surface", label: "text-success" },
};

/** "Pedido de la mesa": ítems de la sesión por pedido, con estado textual y en vivo (F3.5). */
export function TableStatus({ sessionId, tableNumber, onClose, onAccount }: {
  sessionId: string; tableNumber: number; onClose: () => void; onAccount: () => void;
}) {
  const [orders, setOrders] = useState<StatusOrder[]>([]);
  const [items, setItems] = useState<StatusItem[]>([]);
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
        client.from("order_items").select("id, order_id, dish_name, portion_name, state, void_reason, created_at")
          .eq("session_id", sessionId).order("created_at"),
        client.from("table_sessions").select("status").eq("id", sessionId).maybeSingle(),
      ]);
      const failed = o.error ?? i.error ?? s.error;
      if (failed) { console.warn("[table-status] refetch failed", failed.code ?? "unknown"); return setError(true); }
      setError(false);
      setLoaded(true);
      setOrders((o.data ?? []) as StatusOrder[]);
      setItems((i.data ?? []) as StatusItem[]);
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

  const groups = groupByOrder(orders, items);
  // Stitch "Estado del Pedido – Mesa 5": una tarjeta por pedido con el estado de cada ítem (texto + icono, nunca solo color).
  return (
    <Screen label="Pedido de la mesa">
      <ScreenHeader title="Pedido de la mesa" tableNumber={tableNumber} onBack={onClose} />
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
        <AnimatePresence initial={false}>
        {groups.map(({ order, items: its }, n) => (
          <m.section key={order.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate"
            transition={{ layout: SPRING.layout }} aria-label={`Pedido ${n + 1}`} className={`${CARD} relative flex flex-col gap-3 p-4`}>
            <Flash trigger={order.status === "sent" ? "sent" : null} />
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-2xl font-bold tracking-tight text-brand">Pedido {n + 1}</h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold tracking-wide text-ink-muted">
                <Clock aria-hidden="true" className="size-3.5" />
                {new Date(order.created_at).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}
              </span>
            </div>
            {order.status === "pending_confirmation" && (
              <p className="flex items-center gap-2 rounded-lg bg-bg p-2 text-sm font-semibold text-ink">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gold/40">
                  <Hourglass aria-hidden="true" className="size-[18px]" />
                </span>
                Esperando confirmación del mesero
              </p>
            )}
            <ul className="flex flex-col">
              {its.map((i) => {
                const Icon = ITEM_STATES[i.state].icon;
                const done = i.state === "anulado" || i.state === "rechazado";
                return (
                  <li key={i.id} className="relative flex items-center gap-4 border-t border-border py-2.5 first:border-t-0">
                    <Flash trigger={i.state} />
                    <Pop value={i.state} className={`flex size-8 shrink-0 items-center justify-center rounded-full ${STEP[i.state]?.circle ?? "bg-bg text-ink-muted"}`}>
                      <Icon aria-hidden="true" className="size-[18px]" />
                    </Pop>
                    <span className="flex min-w-0 flex-col">
                      <span className={`text-[15px] font-semibold ${done ? "text-ink-muted line-through" : "text-ink"}`}>
                        {i.dish_name} · {i.portion_name}
                      </span>
                      <span className={`text-[13px] font-semibold ${STEP[i.state]?.label ?? "text-ink-muted"}`}>{itemStatusLabel(i)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </m.section>
        ))}
        </AnimatePresence>

        <div className="flex items-center gap-3 rounded-card border border-border bg-surface p-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-bg text-ink-muted">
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
