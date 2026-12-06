import type { Breadcrumb, Event } from "@sentry/nextjs";

// Opciones comunes de Sentry (navegador y servidor). Sin NEXT_PUBLIC_SENTRY_DSN el SDK queda apagado.
// Este módulo lo importa el navegador: no puede tener secretos ni `server-only`.

// Claves exactas: un patrón parcial como /name/ taparía `filename` de las trazas.
const SENSITIVE_KEY =
  /^(pin|new_pin|phone|telefono|email|correo|name|nombre|full_name|display_name|staff_name|password|secret|token|cookie|cookies|authorization|x-internal-secret|reference|referencia|ip_address)$/i;

/** Quita de un texto lo que parezca dato personal: correos, teléfonos, PIN, query strings y tokens de mesa. */
export function scrubString(value: string): string {
  return value
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/\/m\/(?!\[token\])[^/?#\s"']+/g, "/m/[token]")
    .replace(/(\/[^\s?"']*)\?[^\s"'#]+/g, "$1")
    // Teléfonos (7+ dígitos con separadores) y PIN/números sueltos de 4-6 dígitos. No toca UUID ni `archivo.js:123`.
    .replace(/(?<![\w-])\+?\d[\d\s().-]{5,}\d(?![\w-])/g, "[number]")
    .replace(/(?<![\w.:-])\d{4,6}(?![\w.:-])/g, "[number]");
}

function scrubValue(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return scrubString(value);
  if (depth > 12 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrubValue(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = SENSITIVE_KEY.test(key) && v != null ?"[Filtered]" : scrubValue(v, depth + 1);
  }
  return out;
}

/** beforeSend: sin usuario, cookies, cabeceras, query ni cuerpo; el resto del evento pasa por scrubValue. */
export function scrubEvent<T extends Event>(event: T): T | null {
  try {
    delete event.user;
    if (event.request) {
      event.request = { method: event.request.method, url: event.request.url?.split(/[?#]/)[0] };
    }
    return scrubValue(event) as T;
  } catch {
    return null; // Ante la duda, no se envía.
  }
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  // Las de consola pueden llevar cualquier cosa que se haya impreso.
  if (breadcrumb.category === "console") return null;
  return scrubValue(breadcrumb) as Breadcrumb;
}

export const sentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.NODE_ENV,
  sendDefaultPii: false, // RN-01: nunca true.
  tracesSampleRate: 0, // Solo errores; sin trazas de rendimiento en el piloto.
  beforeSend: scrubEvent,
  beforeSendTransaction: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
};
