import { QR_EXTENSIONS, QR_MAX_BYTES, QR_MIME_TYPES } from "@/lib/local-settings";

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Mismo límite que la columna de la base (12 dígitos de centavos). */
export const MAX_PRICE_CENTS = 999_999_999_999;
export const MAX_QUOTA = 100_000;
export const MAX_PORTIONS = 3;
/** Placeholder: Producto/Seguridad no definió tipos ni tamaño. Debe coincidir con el bucket dish-images. */
export const DISH_IMAGE_EXTENSIONS = QR_EXTENSIONS;

/** RN-02: "12", "12,5" o "12.50" (bolivianos) a centavos enteros. Rechaza negativos y más de 2 decimales. */
export function parsePriceCents(input: unknown): Result<number> {
  const bad: Result<number> = { ok: false, error: "Escribe un precio válido en Bs, por ejemplo 25 o 25,50." };
  if (typeof input !== "string") return bad;
  const m = /^(\d{1,10})(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!m) return bad;
  const cents = Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0") || 0);
  return cents > MAX_PRICE_CENTS ? bad : { ok: true, value: cents };
}

/** RN-04: vacío significa sin cupo (null); si hay valor debe ser un entero > 0. */
export function parseQuota(input: unknown): Result<number | null> {
  if (input == null || (typeof input === "string" && input.trim() === "")) return { ok: true, value: null };
  if (typeof input !== "string" || !/^\d{1,6}$/.test(input.trim()) || Number(input) < 1 || Number(input) > MAX_QUOTA)
    return { ok: false, error: `El cupo diario debe ser un entero entre 1 y ${MAX_QUOTA}, o quedar vacío.` };
  return { ok: true, value: Number(input.trim()) };
}

export function parsePosition(input: unknown): Result<number> {
  if (typeof input !== "string" || !/^\d{1,5}$/.test(input.trim())) return { ok: false, error: "El orden debe ser un entero desde 0." };
  return { ok: true, value: Number(input.trim()) };
}

export function parseName(input: unknown, label = "nombre"): Result<string> {
  const v = typeof input === "string" ? input.trim() : "";
  return v && v.length <= 80 ? { ok: true, value: v } : { ok: false, error: `Escribe un ${label} (máximo 80 caracteres).` };
}

/**
 * Hasta MAX_PORTIONS filas portion_name_i / portion_price_i. Fila vacía se ignora.
 * Con una sola fila, sin nombre pasa a "Única" (D8). Con varias, cada una necesita nombre y precio, sin repetir nombres.
 */
export function parsePortions(form: { get(name: string): unknown }): Result<{ name: string; price_cents: number }[]> {
  const rows: { n: number; name: string; price: string }[] = [];
  for (let i = 0; i < MAX_PORTIONS; i++) {
    const name = String(form.get(`portion_name_${i}`) ?? "").trim();
    const price = String(form.get(`portion_price_${i}`) ?? "").trim();
    if (name || price) rows.push({ n: i + 1, name, price });
  }
  if (!rows.length) return { ok: false, error: "Falta un dato: agrega al menos una porción con su precio." };
  const out: { name: string; price_cents: number }[] = [];
  for (const { n, name, price } of rows) {
    if (!price) return { ok: false, error: `Falta un dato: escribe el precio de la porción ${name || n}.` };
    if (!name && rows.length > 1)
      return { ok: false, error: `Falta un dato: escribe el nombre de la porción ${n}. Si el plato tiene varias porciones, cada una lleva nombre.` };
    const cents = parsePriceCents(price);
    if (!cents.ok) return cents;
    if (name.length > 80) return { ok: false, error: "El nombre de la porción admite máximo 80 caracteres." };
    out.push({ name: name || "Única", price_cents: cents.value });
  }
  const names = out.map((p) => p.name.toLocaleLowerCase("es"));
  if (new Set(names).size !== names.length) return { ok: false, error: "Dos porciones no pueden llamarse igual." };
  return { ok: true, value: out };
}

export function validateDishImage(file: { size: number; type: string }): string | null {
  if (!QR_MIME_TYPES.some((t) => t === file.type)) return "La imagen debe ser PNG, JPEG o WebP.";
  if (file.size > QR_MAX_BYTES) return "La imagen no puede superar 2 MB.";
  return null;
}

/** RN-07: el estado se comunica con texto, no solo con color. */
export const availabilityLabel = (available: boolean) => (available ? "Disponible" : "Agotado");
