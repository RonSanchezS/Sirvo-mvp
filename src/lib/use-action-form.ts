"use client";

import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";
import { type FormEvent, startTransition, useActionState, useEffect, useRef, useState } from "react";

import { getErrorMessage } from "./errors";

/** Estado de las acciones del panel (`done`) y del backoffice (`success`). */
type Result = { error?: string | null; done?: unknown; success?: unknown };

/** Cuánto queda a la vista un "Guardado": al volver a guardar, el aviso nuevo se distingue del anterior. */
const DONE_MS = 5000;

/**
 * useActionState para formularios del panel que conserva lo escrito si la acción devuelve error.
 * Con `<form action={fn}>` React vacía los campos al terminar la acción, también cuando devuelve un error;
 * aquí se envía desde onSubmit (sin reinicio automático) y el formulario se limpia solo cuando sale bien.
 * Si la acción no llega al servidor (sin conexión, versión vieja de la página) el motivo sale en el formulario.
 * `confirmText` pide confirmación antes de enviar; `onSend` avisa de cada envío (p. ej. para saber cuál fue el último).
 */
export function useActionForm<S extends Result>(
  fn: (prev: S, data: FormData) => Promise<S>, init: S, confirmText?: string, onSend?: () => void,
) {
  const [state, dispatch, pending] = useActionState<S, FormData>(async (prev, data) => {
    try {
      return await fn(prev, data);
    } catch (error) {
      unstable_rethrow(error); // redirect() de la acción
      const message = unstable_isUnrecognizedActionError(error) ? "Hay una versión nueva de Sirvo. Recarga la página e intenta de nuevo."
        : getErrorMessage(error instanceof TypeError ? "network" : "unknown");
      return { ...init, error: message };
    }
  }, init as Awaited<S>);
  const ref = useRef<HTMLFormElement>(null);
  const [expired, setExpired] = useState<Awaited<S> | null>(null);

  useEffect(() => {
    if (!(state.done ?? state.success)) return;
    ref.current?.reset(); // tras guardar, los defaultValue ya traen lo nuevo
    const timer = setTimeout(() => setExpired(state), DONE_MS);
    return () => clearTimeout(timer);
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || (confirmText && !confirm(confirmText))) return;
    onSend?.();
    const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(data));
  }

  return { state, done: expired === state ? false : !!(state.done ?? state.success), pending, form: {
    ref, onSubmit,
    // Tocar el botón antes de que cargue el JavaScript: React guarda el envío y lo repite. Sin esto el navegador
    // recargaría la página con los campos en la URL. Con confirmación no se repite, porque la saltaría.
    action: confirmText ? undefined : dispatch,
  } };
}
