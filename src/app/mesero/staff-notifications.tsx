"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

import { Toaster } from "@/components/ui/sonner";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

/** Tono corto con WebAudio (sin archivo). El navegador puede silenciarlo hasta el primer toque en la página. */
function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain).connect(ctx.destination);
    osc.onended = () => void ctx.close();
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Sin audio: el toast igual se muestra.
  }
}

/** Con la app abierta, los avisos llegan por el canal privado staff:<id> (D18), aunque el push falle. */
export function StaffNotifications({ staffId }: { staffId: string }) {
  const router = useRouter();
  useEffect(() => {
    const client = createBrowserSupabaseClient();
    const channel = client.channel(`staff:${staffId}`, { config: { private: true } });
    void client.realtime.setAuth().then(() => {
      channel
        .on("broadcast", { event: "notification" }, ({ payload }: { payload: { kind?: string; title?: string; body?: string; url?: string } }) => {
          const url = payload.url;
          // "Ver" lleva al origen del aviso (solo rutas internas, como sw.js).
          const action = url?.startsWith("/") && !url.startsWith("//") && !url.includes("\\") ? { label: "Ver", onClick: () => router.push(url) } : undefined;
          toast(payload.title ?? "Nuevo aviso", { description: payload.body, action });
          playChime();
          if (payload.kind === "turno") router.refresh(); // la cabecera deja de decir "En turno"
        })
        .subscribe();
    });
    return () => void client.removeChannel(channel);
  }, [staffId, router]);

  return <Toaster position="top-center" />;
}
