// Re-sincroniza una vista en vivo sin depender de que llegue otro aviso de Realtime. Sin React para probarlo en Node.
export const RESYNC_BASE_MS = 2_000;
export const RESYNC_MAX_MS = 15_000;

/**
 * Vuelve a llamar `refetch` al recuperar la red o la pestaña, y mientras `failing` sea true con espera creciente
 * (2 s, 4 s… hasta 15 s). Sin esto un fallo puntual dejaba el error fijo hasta recargar la página.
 * Devuelve la limpieza. `onDiag` recibe solo el motivo y el intento (nunca ids, tokens ni datos).
 */
export function watchResync(
  failing: boolean,
  refetch: () => void,
  target: EventTarget = window,
  onDiag: (reason: "retry" | "online" | "visible", attempt: number) => void = () => {},
): () => void {
  let attempt = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = () => {
    timer = setTimeout(() => {
      onDiag("retry", ++attempt);
      refetch();
      schedule(); // se cancela con la limpieza cuando `failing` pasa a false
    }, Math.min(RESYNC_BASE_MS * 2 ** attempt, RESYNC_MAX_MS));
  };
  if (failing) schedule();
  const now = (reason: "online" | "visible") => () => { onDiag(reason, attempt); refetch(); };
  const online = now("online");
  const visible = () => { if (typeof document === "undefined" || document.visibilityState === "visible") now("visible")(); };
  target.addEventListener("online", online);
  target.addEventListener("visibilitychange", visible);
  return () => {
    clearTimeout(timer);
    target.removeEventListener("online", online);
    target.removeEventListener("visibilitychange", visible);
  };
}
