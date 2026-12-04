export const ORDER_MODES = ["directo", "aprobacion"] as const;
export const ASSIGNMENT_MODES = ["automatica", "zonas"] as const;
/** Placeholder: Producto/Seguridad no definió tipos ni tamaño. Debe coincidir con el bucket local-assets. */
export const QR_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const QR_MAX_BYTES = 2 * 1024 * 1024;
export const QR_EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export type LocalSettingsInput = {
  order_mode: (typeof ORDER_MODES)[number];
  assignment_mode: (typeof ASSIGNMENT_MODES)[number];
  day_close_time: string;
  ready_timeout_min: number;
};

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseLocalSettings(form: { get(name: string): unknown }): Result<LocalSettingsInput> {
  const order = form.get("order_mode");
  const assignment = form.get("assignment_mode");
  const hour = form.get("day_close_hour");
  const timeout = form.get("ready_timeout_min");
  if (!ORDER_MODES.some((m) => m === order)) return { ok: false, error: "Elige un modo de pedido válido." };
  if (!ASSIGNMENT_MODES.some((m) => m === assignment)) return { ok: false, error: "Elige un modo de asignación válido." };
  if (typeof hour !== "string" || !/^\d{1,2}$/.test(hour) || Number(hour) > 23)
    return { ok: false, error: "La hora de cierre debe estar entre 0 y 23." };
  if (typeof timeout !== "string" || !/^\d{1,2}$/.test(timeout) || Number(timeout) < 1 || Number(timeout) > 60)
    return { ok: false, error: "La espera debe ser un número entero entre 1 y 60 minutos." };
  return {
    ok: true,
    value: {
      order_mode: order as LocalSettingsInput["order_mode"],
      assignment_mode: assignment as LocalSettingsInput["assignment_mode"],
      day_close_time: `${hour.padStart(2, "0")}:00`,
      ready_timeout_min: Number(timeout),
    },
  };
}

export function validateQrFile(file: { size: number; type: string }): string | null {
  if (!QR_MIME_TYPES.some((t) => t === file.type)) return "El QR debe ser una imagen PNG, JPEG o WebP.";
  if (file.size > QR_MAX_BYTES) return "El QR no puede superar 2 MB.";
  return null;
}
