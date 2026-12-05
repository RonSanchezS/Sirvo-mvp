"use client";

import { CheckCircle2, Download, Share } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";

import { onboardingDone, PUSH_LATER_KEY } from "@/lib/push";

import { EnablePush, usePushState } from "../enable-push";

// Evento de Chrome/Android aún sin tipos en lib.dom.
type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

const buttonClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold";

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`paso-${n}`} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
      <h2 id={`paso-${n}`} className="text-lg font-semibold text-ink">{n}. {title}</h2>
      {children}
    </section>
  );
}

export function Onboarding() {
  const router = useRouter();
  const [state, refresh] = usePushState();
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault(); // se muestra con nuestro botón, tras un gesto
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => { setInstallEvent(null); refresh(); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [refresh]);

  if (!state) return null;
  const done = onboardingDone(state);

  return (
    <>
      <Step n={1} title="Instala la app">
        {state.standalone ? (
          <p className="flex items-center gap-2 text-base font-semibold text-ink">
            <CheckCircle2 aria-hidden="true" className="size-5 text-[#2E7D32]" /> App instalada
          </p>
        ) : state.ios ? (
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-base text-ink">
            <li>
              En Safari, toca <Share aria-label="Compartir" className="inline size-5 align-text-bottom" />{" "}
              <strong>Compartir</strong>.
            </li>
            <li>Elige <strong>Agregar a inicio</strong> y luego <strong>Agregar</strong>.</li>
            <li>Abre Sirvo desde el ícono de tu pantalla de inicio y vuelve a esta pantalla.</li>
          </ol>
        ) : installEvent ? (
          <button
            type="button"
            onClick={async () => {
              await installEvent.prompt();
              await installEvent.userChoice;
              setInstallEvent(null);
              refresh();
            }}
            className={`${buttonClass} bg-brand-strong text-white`}
          >
            <Download aria-hidden="true" className="size-5" /> Instalar app
          </button>
        ) : (
          <p className="text-base text-ink">
            En el menú del navegador (⋮), elige <strong>Instalar app</strong> o{" "}
            <strong>Agregar a pantalla de inicio</strong>.
          </p>
        )}
      </Step>
      <Step n={2} title="Activa los avisos">
        <EnablePush state={state} onChange={refresh} />
      </Step>
      {done ? (
        <button
          type="button"
          onClick={() => { localStorage.removeItem(PUSH_LATER_KEY); router.push("/mesero"); }}
          className={`${buttonClass} bg-brand-strong text-white`}
        >
          Ir a Mesas
        </button>
      ) : (
        <button
          type="button"
          onClick={() => { localStorage.setItem(PUSH_LATER_KEY, "1"); router.push("/mesero"); }}
          className={`${buttonClass} border border-border bg-surface text-ink`}
        >
          Hacerlo después
        </button>
      )}
    </>
  );
}
