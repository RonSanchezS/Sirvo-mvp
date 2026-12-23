"use client";

import { Bell, BellRing } from "lucide-react";
import * as m from "motion/react-m";
import { useEffect, useState } from "react";

import { callButtonLabel } from "@/lib/call-waiter";
import { EASE } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { cn } from "cn";

/** "Llamar al mesero" (F3.6): el RPC es idempotente; el estado abierto se lee al cargar para sobrevivir a un refresh. */
export function CallWaiter({ sessionId, pulse, className, short }: {
  sessionId: string;
  /** Avisos del tópico de la sesión: cuando el mesero atiende, el botón vuelve a estar disponible (F3.6). */
  pulse: number;
  className?: string;
  /** Encabezado del menú (Stitch): se lee solo "Mesero". */ short?: boolean;
}) {
  const [called, setCalled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [rings, setRings] = useState(0); // solo sube al llamar con exito: nunca suena al leer un llamado abierto

  useEffect(() => {
    // RLS limita la lectura a los llamados de la mesa; se filtra por el propio dispositivo.
    const client = createBrowserSupabaseClient();
    void client.auth.getUser().then(async ({ data }) => {
      // Sin usuario no hay llamado propio que leer; antes se enviaba device_uid="" (22P02 en los logs).
      const uid = data.user?.id;
      if (!uid) return setReady(true);
      const { data: rows } = await client.from("waiter_calls").select("id")
        .eq("session_id", sessionId).eq("device_uid", uid).eq("kind", "atencion").is("resolved_at", null).limit(1);
      setCalled(!!rows?.length);
      setReady(true);
    });
  }, [sessionId, pulse]);
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(false), 6000);
    return () => clearTimeout(t);
  }, [error]);

  async function call() {
    if (busy || called) return; // doble clic
    setBusy(true);
    setError(false);
    const res = await callRpc("call_waiter", { p_session: sessionId });
    setBusy(false);
    if (res.ok) {
      setCalled(true);
      setRings((n) => n + 1);
    }
    else setError(true);
  }

  const Icon = called ? BellRing : Bell;
  return (
    <>
      <button
        type="button" aria-label={callButtonLabel(called)} disabled={!ready || busy || called} onClick={() => void call()}
        className={cn("inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 text-[13px] font-semibold disabled:cursor-not-allowed", className)}
      >
        <m.span key={rings} className="inline-flex" initial={false} animate={rings ? { rotate: [0, -15, 12, -8, 0] } : undefined}
          transition={{ duration: 0.5, ease: EASE.standard }}>
          <Icon aria-hidden="true" className="size-[18px]" />
        </m.span>
        {short && !called ? "Mesero" : callButtonLabel(called)}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-brand-strong">No pudimos avisar al mesero: falló la conexión. Intenta de nuevo o llámalo con la mano.</p>}
    </>
  );
}
