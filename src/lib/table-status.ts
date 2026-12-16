export type ItemState = "nuevo" | "preparando" | "listo" | "entregado" | "anulado" | "rechazado";

export type StatusItem = {
  id: string; order_id: string; dish_name: string; portion_name: string; state: ItemState; void_reason: string | null; created_at: string;
};
export type StatusOrder = { id: string; status: "pending_confirmation" | "sent"; created_at: string };

export const TABLE_CLOSED_MSG = "Mesa cerrada. ¡Gracias!";

const LABELS: Record<ItemState, string> = {
  nuevo: "Recibido", preparando: "Preparando", listo: "Listo", entregado: "Entregado",
  anulado: "Anulado", rechazado: "No disponible por alérgeno",
};

/** Texto de estado de un ítem (RN-01); el anulado añade su motivo. */
export function itemStatusLabel(item: Pick<StatusItem, "state" | "void_reason">): string {
  const base = LABELS[item.state] ?? "Recibido";
  return item.state === "anulado" && item.void_reason ? `${base}: ${item.void_reason}` : base;
}

/** Agrupa los ítems por pedido, en el orden de los pedidos (los pedidos sin ítems se omiten). */
export function groupByOrder<T extends StatusItem>(orders: StatusOrder[], items: T[]) {
  return orders
    .map((order) => ({ order, items: items.filter((i) => i.order_id === order.id) }))
    .filter((g) => g.items.length > 0);
}

/** Ítem con precio y horas reales, para "Estado del pedido" del comensal. */
export type ProgressItem = StatusItem & {
  unit_price_cents: number; preparing_at: string | null; ready_at: string | null; delivered_at: string | null;
};

const isLive = (i: Pick<StatusItem, "state">) => i.state !== "anulado" && i.state !== "rechazado";

/** Suma de los ítems que se cobran (RN-01: sin anulados ni rechazados), igual que `session_balance_v`. */
export function liveTotalCents(items: ProgressItem[]): number {
  return items.reduce((sum, i) => (isLive(i) ? sum + i.unit_price_cents : sum), 0);
}

export const PROGRESS_STEPS = ["nuevo", "preparando", "listo", "entregado"] as const;

/**
 * Avance de un pedido cuyos ítems van a ritmos distintos: "Listo" y "Entregado" exigen todos los ítems vigentes;
 * "Preparando" basta con que uno haya empezado. `times[n]` es la hora real del paso, o null si no ocurrió.
 * Devuelve null si no queda ningún ítem vigente.
 */
export function orderProgress(order: StatusOrder, items: ProgressItem[]) {
  const live = items.filter(isLive);
  if (!live.length) return null;
  const all = (...states: ItemState[]) => live.every((i) => states.includes(i.state));
  const step = all("entregado") ? 3 : all("listo", "entregado") ? 2 : all("nuevo") ? 0 : 1;
  const sorted = (key: "preparing_at" | "ready_at" | "delivered_at") =>
    live.flatMap((i) => i[key] ?? []).sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    step,
    total: live.length,
    delivered: live.filter((i) => i.state === "entregado").length,
    times: [
      order.created_at,
      step >= 1 ? sorted("preparing_at")[0] ?? null : null,
      step >= 2 ? sorted("ready_at").at(-1) ?? null : null,
      step >= 3 ? sorted("delivered_at").at(-1) ?? null : null,
    ],
  };
}

/** Une los ítems iguales en una línea "2×"; si difieren en estado, motivo o precio quedan separados. */
export function groupLines(items: ProgressItem[]) {
  const lines = new Map<string, { item: ProgressItem; qty: number }>();
  for (const item of items) {
    const key = JSON.stringify([item.dish_name, item.portion_name, item.unit_price_cents, item.state, item.void_reason]);
    const line = lines.get(key);
    if (line) line.qty++; else lines.set(key, { item, qty: 1 });
  }
  return [...lines.values()];
}
