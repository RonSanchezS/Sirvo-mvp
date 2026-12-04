"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { callButtonLabel } from "@/lib/call-waiter";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

/** "Llamar al mesero" (F3.6): el RPC es idempotente; el estado abierto se lee al cargar para sobrevivir a un refresh. */
export function CallWaiter({ sessionId }: { sessionId: string }) {
  const [called, setCalled] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    // RLS limita la lectura a los llamados de la mesa; se filtra por el propio dispositivo.
    const client = createBrowserSupabaseClient();
    void client.auth.getUser().then(async ({ data }) => {
      const { data: rows } = await client.from("waiter_calls").select("id")
        .eq("session_id", sessionId).eq("device_uid", data.user?.id ?? "").is("resolved_at", null).limit(1);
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

  return (
    <>
      <Button variant="outline" disabled={!ready || busy || called} onClick={() => void call()}>
        {callButtonLabel(called)}
      </Button>
      {error && <p role="alert">No pudimos avisar al mesero. Intenta de nuevo.</p>}
    </>
  );
}
