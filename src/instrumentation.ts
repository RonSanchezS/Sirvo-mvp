import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "@/lib/sentry";

// Mismas opciones en Node y edge; sin DSN, Sentry.init no envía nada.
export function register() {
  Sentry.init(sentryOptions);
}

// Errores de Server Components, route handlers, server actions y proxy.
export const onRequestError = Sentry.captureRequestError;
