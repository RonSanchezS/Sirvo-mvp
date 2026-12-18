"use client";

import { type FormEvent, startTransition, useActionState, useEffect, useRef, useState } from "react";

/** Estado de las acciones del panel (`done`) y del backoffice (`success`). */
type Result = { error?: string | null; done?: unknown; success?: unknown };

/** Cuánto queda a la vista un "Guardado": al volver a guardar, el aviso nuevo se distingue del anterior. */
const DONE_MS = 5000;

/**
 * useActionState para formularios del panel que conserva lo escrito si la acción devuelve error.
 * Con `<form action={fn}>` React vacía los campos al terminar la acción, también cuando devuelve un error;
 * aquí se envía desde onSubmit (sin reinicio automático) y el formulario se limpia solo cuando sale bien.
 * `confirmText` pide confirmación antes de enviar; `onSend` avisa de cada envío (p. ej. para saber cuál fue el último).
 */
export function useActionForm<S extends Result>(
  fn: (prev: S, data: FormData) => Promise<S>, init: S, confirmText?: string, onSend?: () => void,
) {
  const [state, dispatch, pending] = useActionState<S, FormData>(fn, init as Awaited<S>);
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

  return { state, done: expired === state ? false : !!(state.done ?? state.success), pending, form: { ref, onSubmit } };
}
