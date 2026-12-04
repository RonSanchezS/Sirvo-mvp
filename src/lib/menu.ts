export const MAX_TEXT = 120;
export const MAX_QTY = 20;

export type Portion = { id: string; name: string; price_cents: number; position: number };
export type Extra = { id: string; name: string; price_cents: number };
export type Availability = { dish_id: string; available: boolean; remaining: number | null };

/** RN-04: el precio mostrado parte de la porción más barata. */
export function fromPriceCents(portions: Pick<Portion, "price_cents">[]): number | null {
  return portions.length ? Math.min(...portions.map((p) => p.price_cents)) : null;
}

export function availabilityMap(rows: Availability[]): Map<string, Availability> {
  return new Map(rows.map((r) => [r.dish_id, r]));
}

/** CA-02: el total es (porción + extras) × cantidad. */
export function lineTotalCents(portion: Pick<Portion, "price_cents">, extras: Pick<Extra, "price_cents">[], qty: number): number {
  return (portion.price_cents + extras.reduce((s, e) => s + e.price_cents, 0)) * qty;
}

/** RN-03: alergia y notas admiten hasta 120 caracteres. */
export const textTooLong = (text: string): boolean => text.length > MAX_TEXT;

export type Selection = { portionId: string | null; allergyNote: string; notes: string; qty: number };

/** CA-02 y CA-03: devuelve el motivo por el que no se puede agregar, o null. */
export function selectionError(s: Selection, maxQty: number | null = null): string | null {
  if (!s.portionId) return "Elige una porción.";
  if (textTooLong(s.allergyNote)) return `La alergia admite máximo ${MAX_TEXT} caracteres.`;
  if (textTooLong(s.notes)) return `Las notas admiten máximo ${MAX_TEXT} caracteres.`;
  if (!Number.isInteger(s.qty) || s.qty < 1 || s.qty > MAX_QTY) return `La cantidad debe estar entre 1 y ${MAX_QTY}.`;
  if (maxQty !== null && s.qty > maxQty) return "La cantidad supera lo disponible.";
  return null;
}
