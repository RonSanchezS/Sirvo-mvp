export type CartItem = {
  id: string; dish_id: string; portion_id: string; qty: number; unit_price_cents: number; reserved_until: string;
};
export type RefreshResult = { reserved_until: string | null; sold_out: string[] };

export const isExpired = (item: Pick<CartItem, "reserved_until">, now: number): boolean =>
  new Date(item.reserved_until).getTime() <= now;

/** RN-04: el total usa el precio congelado; los ítems agotados no suman. */
export function cartTotalCents(items: Pick<CartItem, "id" | "qty" | "unit_price_cents">[], soldOut: ReadonlySet<string> = new Set()): number {
  return items.filter((i) => !soldOut.has(i.id)).reduce((s, i) => s + i.unit_price_cents * i.qty, 0);
}

/** Milisegundos hasta el primer vencimiento de los ítems vigentes, o null si no hay ninguno vigente. */
export function msUntilExpiry(items: Pick<CartItem, "reserved_until">[], now: number): number | null {
  const live = items.filter((i) => !isExpired(i, now)).map((i) => new Date(i.reserved_until).getTime() - now);
  return live.length ? Math.min(...live) : null;
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export type OrderStatus = "pending_confirmation" | "sent";
export type SubmitResult = { order_id: string; status: OrderStatus };

/** F3.4: mensaje exacto según el estado inicial del pedido. */
export const submitMessage = (status: OrderStatus): string =>
  status === "sent" ? "¡Enviado a cocina!" : "Esperando confirmación del mesero";

/** D19: una clave por intención de envío; se conserva en sessionStorage y se reusa en cada reintento hasta el ok.
 * `intent` describe lo que se envía (platos, monto…): si cambia es otra intención y lleva otra clave. Si no, tras un
 * envío que llegó sin respuesta, el siguiente (con otros platos u otro monto) recibiría el resultado del anterior. */
export function getOrderKey(storage: Pick<Storage, "getItem" | "setItem">, sessionId: string, intent = ""): string {
  const name = `sirvo:order-key:${sessionId}`;
  const [savedIntent, saved] = (storage.getItem(name) ?? "").split("\n");
  if (saved && savedIntent === intent) return saved;
  const key = crypto.randomUUID();
  storage.setItem(name, `${intent}\n${key}`);
  return key;
}

export const clearOrderKey = (storage: Pick<Storage, "removeItem">, sessionId: string): void =>
  storage.removeItem(`sirvo:order-key:${sessionId}`);
