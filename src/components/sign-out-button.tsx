"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { cn } from "cn";

/**
 * Cierra la sesión del dispositivo (celular o tablet compartidos) y vuelve al ingreso.
 * También da de baja los avisos push del navegador: si no, la próxima persona recibiría los de la anterior.
 */
export function SignOutButton({ to, className, label = "Cerrar sesión" }: { to: string; className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      await (await registration?.pushManager.getSubscription())?.unsubscribe();
    } catch {
      // Sin service worker o sin permiso: no hay avisos que dar de baja.
    }
    await createBrowserSupabaseClient().auth.signOut().catch(() => {});
    // Navegación completa: limpia el estado en memoria de la persona anterior.
    location.replace(to);
  }

  return (
    <button type="button" disabled={busy} onClick={() => void signOut()}
      className={cn("inline-flex min-h-12 items-center gap-2 rounded-lg px-3 text-[15px] font-semibold text-ink-muted hover:bg-bg hover:text-ink disabled:opacity-60", className)}>
      <LogOut aria-hidden="true" className="size-5 shrink-0" />{busy ? "Cerrando sesión…" : label}
    </button>
  );
}
