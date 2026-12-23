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

/** Un plato que el local ocultó durante la visita ya no viene en la lectura: tampoco se puede pedir. */
export const isSoldOut = (avail: Map<string, Availability>, dishId: string): boolean =>
  avail.size > 0 && !avail.get(dishId)?.available;

/** CA-02: el total es (porción + extras) × cantidad. */
export function lineTotalCents(portion: Pick<Portion, "price_cents">, extras: Pick<Extra, "price_cents">[], qty: number): number {
  return (portion.price_cents + extras.reduce((s, e) => s + e.price_cents, 0)) * qty;
}

/** RN-03: alergia y notas admiten hasta 120 caracteres. */
export const textTooLong = (text: string): boolean => text.length > MAX_TEXT;

/** Pestaña inicial del rail de categorías: muestra todos los platos en el orden de las categorías. */
export const ALL_CATEGORIES = "all";
export const ALL_CATEGORIES_LABEL = "Ver todos";
export const EMPTY_CATEGORY = "Esta categoría aún no tiene platos.";

/** Platos con al menos una porción (D8) de la pestaña elegida. */
export function dishesForTab<D extends { category_id: string; dish_portions: unknown[] }>(
  dishes: D[], categoryIds: string[], tab: string | null,
): D[] {
  const priced = dishes.filter((d) => d.dish_portions.length > 0);
  if (tab !== ALL_CATEGORIES) return priced.filter((d) => d.category_id === tab);
  return categoryIds.flatMap((id) => priced.filter((d) => d.category_id === id));
}

/** otherAllergy: el comensal marcó "Otros" y debe escribir cuál es. */
export type Selection = { portionId: string | null; allergyNote: string; notes: string; qty: number; otherAllergy?: boolean };

/** CA-02 y CA-03: devuelve el motivo por el que no se puede agregar, o null. */
export function selectionError(s: Selection, maxQty: number | null = null): string | null {
  if (!s.portionId) return "Elige una porción.";
  if (s.otherAllergy && !s.allergyNote.trim()) return "Falta un dato: escribe a qué eres alérgico en \"Otros\".";
  if (textTooLong(s.allergyNote)) return `La alergia admite máximo ${MAX_TEXT} caracteres.`;
  if (textTooLong(s.notes)) return `Las notas admiten máximo ${MAX_TEXT} caracteres.`;
  if (!Number.isInteger(s.qty) || s.qty < 1 || s.qty > MAX_QTY) return `La cantidad debe estar entre 1 y ${MAX_QTY}.`;
  if (maxQty !== null && s.qty > maxQty) return "La cantidad supera lo disponible.";
  return null;
}
