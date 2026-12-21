import { formatBs } from "./money";

export type AccountItem = { id: string; dish_name: string; portion_name: string; unit_price_cents: number };
export type Account = {
  items: AccountItem[];
  total_cents: number;
  paid_cents: number;
  balance_cents: number;
  qr_path: string | null;
  fiscal: { nit_ci: string; razon_social: string; phone: string | null; phone_consent: boolean } | null;
};

/** D8: la porción única no se nombra al comensal. */
export const portionText = (name: string) => (name === "Única" ? "" : name);

/** Una línea por plato y porción con su cantidad: order_items guarda una fila por unidad (D7). */
export function groupAccountItems(items: AccountItem[]) {
  const lines = new Map<string, { item: AccountItem; qty: number }>();
  for (const i of items) {
    const key = JSON.stringify([i.dish_name, i.portion_name, i.unit_price_cents]);
    const line = lines.get(key);
    if (line) line.qty += 1;
    else lines.set(key, { item: i, qty: 1 });
  }
  return [...lines.values()];
}

/** Texto del comprobante: detalle de ítems, total, pagado y saldo (sin propina). */
export function buildShareText(localName: string, tableNumber: number, a: Pick<Account, "items" | "total_cents" | "paid_cents" | "balance_cents">): string {
  const lines = groupAccountItems(a.items).map(({ item: i, qty }) => {
    const portion = portionText(i.portion_name);
    return `- ${qty > 1 ? `${qty} × ` : ""}${i.dish_name}${portion ? ` (${portion})` : ""}: ${formatBs(i.unit_price_cents * qty)}`;
  });
  return [
    `Cuenta de ${localName} · Mesa ${tableNumber}`,
    ...lines,
    `Total: ${formatBs(a.total_cents)}`,
    `Pagado: ${formatBs(a.paid_cents)}`,
    `Saldo: ${formatBs(a.balance_cents)}`,
  ].join("\n");
}

/** wa.me sin número: el comensal elige el contacto en WhatsApp. */
export function whatsappUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
