"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  groupByOrder, itemStatusLabel, type StatusItem, type StatusOrder, TABLE_CLOSED_MSG,
} from "@/lib/table-status";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

/** "Pedido de la mesa": ítems de la sesión por pedido, con estado textual y en vivo (F3.5). */
export function TableStatus({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const [orders, setOrders] = useState<StatusOrder[]>([]);
  const [items, setItems] = useState<StatusItem[]>([]);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState(false);

  // RLS deja leer al dispositivo solo los pedidos y la sesión de su mesa.
  const refetch = useCallback(async () => {
    const client = createBrowserSupabaseClient();
    const [o, i, s] = await Promise.all([
      client.from("orders").select("id, status, created_at").eq("session_id", sessionId).order("created_at"),
      client.from("order_items").select("id, order_id, dish_name, portion_name, state, void_reason, created_at")
        .eq("session_id", sessionId).order("created_at"),
      client.from("table_sessions").select("status").eq("id", sessionId).maybeSingle(),
    ]);
    if (o.error || i.error || s.error) return setError(true);
    setError(false);
    setOrders((o.data ?? []) as StatusOrder[]);
    setItems((i.data ?? []) as StatusItem[]);
    setClosed(s.data?.status === "closed");
  }, [sessionId]);

  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } });
    client.realtime.setAuth().then(() => {
      void refetch(); // también al montar si el canal tarda o falla
      channel.on("broadcast", { event: "change" }, () => void refetch())
        // SUBSCRIBED llega al montar y en cada reconexión: recupera los avisos perdidos.
        .subscribe((status) => { if (status === "SUBSCRIBED") void refetch(); });
    });
    return () => void client.removeChannel(channel);
  }, [sessionId, refetch]);

  const groups = groupByOrder(orders, items);
  return (
    <div role="dialog" aria-modal="true" aria-label="Pedido de la mesa" className="fixed inset-0 z-20 overflow-y-auto bg-background p-6">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">Pedido de la mesa</h2>
        {closed && <p role="status" className="rounded-card border border-border bg-surface p-3 font-semibold">{TABLE_CLOSED_MSG}</p>}
        {error && <p role="alert">No pudimos actualizar el estado. Reintentando al reconectar.</p>}
        {!groups.length && !error && <p>Aún no hay pedidos en la mesa.</p>}
        {groups.map(({ order, items: its }, n) => (
          <section key={order.id} aria-label={`Pedido ${n + 1}`} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
            <h3 className="font-medium text-ink">
              Pedido {n + 1} · {new Date(order.created_at).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" })}
            </h3>
            {order.status === "pending_confirmation" && <p className="text-sm">Esperando confirmación del mesero</p>}
            <ul className="flex flex-col gap-1">
              {its.map((i) => (
                <li key={i.id} className="flex justify-between gap-2">
                  <span>{i.dish_name} · {i.portion_name}</span>
                  <span className="font-medium">{itemStatusLabel(i)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <Button size="lg" variant="outline" onClick={onClose}>Cerrar</Button>
      </div>
    </div>
  );
}
