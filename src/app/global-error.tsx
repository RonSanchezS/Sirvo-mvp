"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Último recurso cuando falla el layout raíz; reemplaza todo el documento.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <main style={{ padding: "2rem", fontFamily: "system-ui, sans-serif" }}>
          <h1>Algo salió mal</h1>
          <p>Intenta de nuevo. Si el problema sigue, avisa a la persona encargada.</p>
          <button type="button" onClick={() => reset()}>Reintentar</button>
        </main>
      </body>
    </html>
  );
}
