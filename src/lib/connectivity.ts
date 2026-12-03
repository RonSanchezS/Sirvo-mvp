// Estados de conexión para <OfflineBanner/>. Sin dependencias de React para poder probarlo en Node.
export const CHANNEL_FAILURE_GRACE_MS = 3_000;

const FAILING_CHANNEL_STATUSES = new Set(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]);

export function isFailingChannelStatus(status: string | undefined): boolean {
  return status !== undefined && FAILING_CHANNEL_STATUSES.has(status);
}

// Avisa `true` tras 3 s seguidos de fallo y `false` al recuperarse. Devuelve la función de limpieza.
export function watchChannelFailure(failing: boolean, onDownChange: (down: boolean) => void): () => void {
  if (!failing) return () => {};
  let down = false;
  const timer = setTimeout(() => {
    down = true;
    onDownChange(true);
  }, CHANNEL_FAILURE_GRACE_MS);
  return () => {
    clearTimeout(timer);
    if (down) onDownChange(false);
  };
}

// Avisa de inmediato cuando el navegador pierde o recupera la red.
export function watchBrowserOnline(
  onOfflineChange: (offline: boolean) => void,
  target: EventTarget = window,
  isOnline: () => boolean = () => navigator.onLine,
): () => void {
  const goOnline = () => onOfflineChange(false);
  const goOffline = () => onOfflineChange(true);
  onOfflineChange(!isOnline());
  target.addEventListener("online", goOnline);
  target.addEventListener("offline", goOffline);
  return () => {
    target.removeEventListener("online", goOnline);
    target.removeEventListener("offline", goOffline);
  };
}
