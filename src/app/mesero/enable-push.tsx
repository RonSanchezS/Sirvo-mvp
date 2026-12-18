"use client";

import { BellOff, BellRing, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { enablePush, needsInstall, type PushState, readPushState, syncPush } from "@/lib/push";

const MESSAGES = {
  denied: "Bloqueaste los avisos. Actívalos en los ajustes del navegador para este sitio y vuelve a intentar.",
  unsupported: "Este navegador no admite avisos. Usa Chrome en Android o Safari en iPhone con la app instalada.",
  error: "No pudimos activar los avisos. Intenta de nuevo.",
} as const;

/** Estado de instalación y avisos de este dispositivo; `null` hasta leerlo en el navegador. */
export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  const refresh = useCallback(() => void readPushState().then(setState), []);
  // Con el permiso ya dado, vuelve a guardar la suscripción a nombre de quien está logueado (ver syncPush).
  useEffect(() => {
    void readPushState().then(async (s) => {
      setState(s);
      if (s.permission === "granted" && !needsInstall(s)) {
        await syncPush();
        setState(await readPushState());
      }
    });
  }, []);
  return [state, refresh] as const;
}

/** Estado de los avisos y botón "Activar avisos" (RN-01: el permiso se pide solo al tocarlo). */
export function EnablePush({ state, onChange }: { state: PushState; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<keyof typeof MESSAGES | null>(null);

  if (needsInstall(state)) {
    return (
      <p className="text-base text-ink">
        En iPhone, primero instala la app.{" "}
        <Link href="/mesero/instalar" className="font-semibold text-brand-strong underline">Ver cómo instalarla</Link>
      </p>
    );
  }
  if (state.permission === "granted" && state.subscribed) {
    return (
      <p role="status" className="flex items-center gap-2 text-base font-semibold text-ink">
        <CheckCircle2 aria-hidden="true" className="size-5 text-success" /> Avisos activados en este dispositivo
      </p>
    );
  }
  const shown = error ?? (state.permission === "denied" ? "denied" : state.permission === "unsupported" ? "unsupported" : null);

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={busy || state.permission === "unsupported"}
        onClick={async () => {
          setBusy(true);
          const result = await enablePush();
          setBusy(false);
          setError(result === "ok" ? null : result);
          onChange();
        }}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-strong px-5 text-base font-semibold text-white disabled:opacity-60"
      >
        <BellRing aria-hidden="true" className="size-5" />
        {busy ? "Activando…" : "Activar avisos"}
      </button>
      {shown && (
        <p role="alert" className="flex items-start gap-2 text-sm text-ink">
          <BellOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-strong" /> {MESSAGES[shown]}
        </p>
      )}
    </div>
  );
}
