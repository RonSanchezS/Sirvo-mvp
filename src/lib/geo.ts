export type Position = { lat: number; lng: number; accuracy: number };

/** Pide la ubicación del dispositivo; si falla, devuelve el motivo listo para mostrar. */
export function getPosition(): Promise<{ ok: true; value: Position } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ ok: false, error: "Este navegador no permite compartir la ubicación." });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ ok: true, value: { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy } }),
      (e) => resolve({
        ok: false,
        error: e.code === e.PERMISSION_DENIED ? "No diste permiso de ubicación. Actívalo en los ajustes del navegador para este sitio."
          : e.code === e.TIMEOUT ? "La ubicación tardó demasiado. Acércate a una ventana e intenta de nuevo."
          : "Tu dispositivo no encontró la ubicación. Revisa que el GPS esté encendido.",
      }),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  });
}
