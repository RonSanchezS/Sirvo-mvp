/** F6.1: tope del rango del reporte, igual al de report_basic (invalid_range). */
export const MAX_REPORT_DAYS = 92;

export type ReportDay = { day: string; orders: number; items: number; total_cents: number };
export type ReportDish = { dish_id: string; dish_name: string; qty: number };
export type Report = { days: ReportDay[]; top: ReportDish[] };

/** Día operativo (D15) de `now` como `YYYY-MM-DD`: la fecha local de `now - day_close_time`. */
export function businessDay(now: Date, timeZone: string, dayCloseTime: string): string {
  const [h, m] = dayCloseTime.split(":").map(Number);
  // shortcut: resta el cierre al instante; exacto en zonas sin horario de verano (America/La_Paz). Revisar si se usan otras.
  return new Date(now.getTime() - (h * 60 + m) * 60_000).toLocaleDateString("en-CA", { timeZone });
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

/** `true` si el rango es válido: fechas ISO, inicio ≤ fin y hasta MAX_REPORT_DAYS días (incluidos). */
export function isValidRange(from: string, to: string): boolean {
  if (!ISO.test(from) || !ISO.test(to)) return false;
  const a = Date.parse(`${from}T00:00:00Z`), b = Date.parse(`${to}T00:00:00Z`);
  return Number.isFinite(a) && Number.isFinite(b) && a <= b && (b - a) / DAY_MS < MAX_REPORT_DAYS;
}
