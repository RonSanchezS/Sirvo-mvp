export const MAX_RANGE = 500; // debe coincidir con tables_bulk_create

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Rango "desde"/"hasta" de números de mesa (RN-01: enteros positivos). */
export function parseTableRange(from: unknown, to: unknown): Result<{ from: number; to: number }> {
  const f = Number(from), t = Number(to);
  if (typeof from !== "string" || typeof to !== "string" || !from.trim() || !to.trim()
    || !Number.isInteger(f) || !Number.isInteger(t) || f < 1) return { ok: false, error: "Escribe números de mesa enteros desde 1." };
  if (t < f) return { ok: false, error: "El número final debe ser mayor o igual al inicial." };
  if (t - f >= MAX_RANGE) return { ok: false, error: `Crea como máximo ${MAX_RANGE} mesas a la vez.` };
  return { ok: true, value: { from: f, to: t } };
}

/** RN-02: URL pública de una mesa con el token del tipo de credencial. */
export function tableUrl(baseUrl: string, token: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/m/${encodeURIComponent(token)}`;
}

export const tableLabel = (number: number) => `Mesa ${number}`;
