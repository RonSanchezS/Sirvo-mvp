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

/** Texto del comprobante: detalle de ítems, total, pagado y saldo (sin propina). */
export function buildShareText(localName: string, tableNumber: number, a: Pick<Account, "items" | "total_cents" | "paid_cents" | "balance_cents">): string {
  const lines = a.items.map((i) => `- ${i.dish_name} (${i.portion_name}): ${formatBs(i.unit_price_cents)}`);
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
