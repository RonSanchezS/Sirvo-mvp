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
