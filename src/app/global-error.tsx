"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Último recurso cuando falla el layout raíz; reemplaza todo el documento. `retry` vuelve a pedir la página; `reset` repetía el mismo error.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
          <h1>No se pudo abrir esta pantalla</h1>
          <p>Falló el servidor o tu conexión a internet. Toca «Reintentar». Si sigue igual, avisa a la persona encargada{error.digest ? ` con este código: ${error.digest}` : ""}.</p>
          <button type="button" onClick={() => retry()}>Reintentar</button>
        </main>
      </body>
    </html>
  );
}
