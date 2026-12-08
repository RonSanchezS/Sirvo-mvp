"use client";

import { Bell, BellRing } from "lucide-react";
import { useEffect, useState } from "react";

import { callButtonLabel } from "@/lib/call-waiter";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { cn } from "cn";

/** "Llamar al mesero" (F3.6): el RPC es idempotente; el estado abierto se lee al cargar para sobrevivir a un refresh. */
export function CallWaiter({ sessionId, className }: { sessionId: string; className?: string }) {
  const [called, setCalled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    // RLS limita la lectura a los llamados de la mesa; se filtra por el propio dispositivo.
    const client = createBrowserSupabaseClient();
    void client.auth.getUser().then(async ({ data }) => {
      // Sin usuario no hay llamado propio que leer; antes se enviaba device_uid="" (22P02 en los logs).
      const uid = data.user?.id;
      if (!uid) return setReady(true);
      const { data: rows } = await client.from("waiter_calls").select("id")
        .eq("session_id", sessionId).eq("device_uid", uid).is("resolved_at", null).limit(1);
      setCalled(!!rows?.length);
      setReady(true);
    });
  }, [sessionId]);

  async function call() {
    if (busy || called) return; // doble clic
    setBusy(true);
    setError(false);
    const res = await callRpc("call_waiter", { p_session: sessionId });
    setBusy(false);
    if (res.ok) setCalled(true);
    else setError(true);
  }

  const Icon = called ? BellRing : Bell;
  return (
    <>
      <button
        type="button" disabled={!ready || busy || called} onClick={() => void call()}
        className={cn("inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 text-[13px] font-semibold disabled:cursor-not-allowed", className)}
      >
        <Icon aria-hidden="true" className="size-[18px]" />
        {callButtonLabel(called)}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-brand-strong">No pudimos avisar al mesero. Intenta de nuevo.</p>}
    </>
  );
}
