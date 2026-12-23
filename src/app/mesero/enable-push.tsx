"use client";

import { BellOff, BellRing, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { enablePush, type EnableResult, needsInstall, type PushState, readPushState, syncPush } from "@/lib/push";

const MESSAGES: Record<Exclude<EnableResult, "ok">, string> = {
  denied: "Bloqueaste los avisos. Actívalos en los ajustes del navegador para este sitio y vuelve a intentar.",
  unsupported: "Este navegador no admite avisos. Usa Chrome en Android o Safari en iPhone con la app instalada.",
  dismissed: "Cerraste el permiso sin responder. Toca «Activar avisos» y elige «Permitir».",
  not_configured: "Los avisos todavía no están configurados en Sirvo. No es un problema de tu celular: avisa al encargado.",
  worker: "El navegador no dejó instalar los avisos. Cierra el modo incógnito, recarga la página e intenta de nuevo.",
  service: "El servicio de avisos del navegador no respondió. Revisa tu internet e intenta de nuevo.",
  session: "Tu sesión venció. Vuelve a ingresar y activa los avisos.",
  network: "Sin conexión. Revisa tu internet e intenta de nuevo.",
  save: "Falló el servidor al guardar este dispositivo. Intenta de nuevo en un momento.",
};

/** Estado de instalación y avisos de este dispositivo; `null` hasta leerlo en el navegador. */
export function usePushState() {
  const [state, setState] = useState<PushState | null>(null);
  const refresh = useCallback(() => void readPushState().then(setState), []);
  // Con el permiso ya dado, vuelve a guardar la suscripción a nombre de quien está logueado (ver syncPush).
  useEffect(() => {
    void readPushState().then(async (s) => {
      setState(s);
      if (s.permission === "granted" && !needsInstall(s)) {
        const result = await syncPush();
        // Suscrito en el navegador pero no en el servidor: sin esto diría "Avisos activados" y no llegaría ninguno.
        setState({ ...await readPushState(), ...(result !== "ok" && { subscribed: false, problem: result }) });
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
  const shown = error ?? state.problem ?? (state.permission === "denied" ? "denied" : state.permission === "unsupported" ? "unsupported" : null);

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
