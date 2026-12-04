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
