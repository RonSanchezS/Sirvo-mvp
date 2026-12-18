// Lógica pura del KDS (F4.2); la comparte el modo TV (F4.3). Sin React para probarla en Node.
export type KdsState = "nuevo" | "preparando" | "listo";

/** Fila de la RPC `kds_items(p_local)`: solo pedidos `sent` e ítems activos del día operativo. */
export type KdsItem = {
  id: string; order_id: string; table_number: number; order_at: string;
  dish_name: string; portion_name: string; removed_ingredients: string[]; extras: { name: string }[]; notes: string | null;
  allergens: string[]; allergy_note: string | null; state: KdsState; ready_at: string | null; ready_overdue: boolean;
};

export type KdsCard = { orderId: string; tableNumber: number; orderAt: string; overdue: boolean; items: KdsItem[] };

/** Columnas en orden, con la acción que mueve el ítem a la siguiente (Listos no tiene botón). */
export const KDS_COLUMNS = [
  { state: "nuevo", title: "Nuevos", action: { label: "Empezar", to: "preparando" } },
  { state: "preparando", title: "Preparando", action: { label: "Listo", to: "listo" } },
  { state: "listo", title: "Listos", action: null },
] as const satisfies readonly { state: KdsState; title: string; action: { label: string; to: KdsState } | null }[];

export const UNDO_MS = 8_000;

/** Agrupa por columna y, dentro de ella, por pedido (una tarjeta "Mesa N · hh:mm"), respetando el orden recibido. */
export function groupKdsColumns(items: KdsItem[]): Record<KdsState, KdsCard[]> {
  const columns: Record<KdsState, KdsCard[]> = { nuevo: [], preparando: [], listo: [] };
  for (const item of items) {
    const cards = columns[item.state];
    if (!cards) continue;
    let card = cards.find((c) => c.orderId === item.order_id);
    if (!card) {
      card = { orderId: item.order_id, tableNumber: item.table_number, orderAt: item.order_at, overdue: false, items: [] };
      cards.push(card);
    }
    card.items.push(item);
    card.overdue ||= item.ready_overdue;
  }
  return columns;
}

/** Contador mm:ss desde `since` (los minutos pueden pasar de 59; nunca negativo). */
export function formatElapsed(since: string, now: number): string {
  const total = Math.max(0, Math.floor((now - Date.parse(since)) / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Texto del ítem en Listos; el vencido cambia el texto además del color (RN-03). */
export function waitingLabel(item: Pick<KdsItem, "ready_at" | "ready_overdue">, now: number): string {
  // Vencido conserva el tiempo: no es lo mismo 1 que 15 minutos de retraso.
  if (item.ready_overdue) return `Esperando retiro · vencido ${formatElapsed(item.ready_at ?? new Date(now).toISOString(), now)}`;
  return `Esperando retiro ${formatElapsed(item.ready_at ?? new Date(now).toISOString(), now)}`;
}

/** Franja "ALERGIA: …" o null si el ítem no declara alérgenos ni nota (RN-02). */
export function allergyText(item: Pick<KdsItem, "allergens" | "allergy_note">): string | null {
  const parts = [item.allergens.join(", "), item.allergy_note?.trim() ?? ""].filter(Boolean);
  return parts.length ? `ALERGIA: ${parts.join(" · ")}` : null;
}

/** El toast "Deshacer" vale 8 s desde la acción. */
export function canUndo(undo: { at: number } | null, now: number): boolean {
  return undo !== null && now - undo.at < UNDO_MS;
}

/** TV (F4.3): índice de la primera tarjeta de cada página. `boxes` son [arriba, abajo] de cada tarjeta y `height` el alto útil;
 *  una tarjeta más alta que la pantalla va sola en su página. */
export function pageStarts(boxes: [number, number][], height: number): number[] {
  const starts = [0];
  if (height <= 0) return starts; // aún sin medir
  for (let i = 1; i < boxes.length; i++) {
    if (boxes[i][1] - boxes[starts[starts.length - 1]][0] > height) starts.push(i);
  }
  return starts;
}
