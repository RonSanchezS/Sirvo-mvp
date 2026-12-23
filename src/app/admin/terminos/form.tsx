"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { useActionForm } from "@/lib/use-action-form";

import { acceptTerms, type TermsState } from "./actions";

export function AcceptForm() {
  const { state, pending, form } = useActionForm<TermsState>(acceptTerms, { error: null });
  // Navegación completa: evita la caché del router del cliente (igual que en cambiar-clave).
  useEffect(() => { if (state.done) window.location.replace("/admin"); }, [state.done]);
  return <form {...form} className="mt-6 grid gap-4">
    {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending || state.done} className="h-13 rounded-lg text-[15px] font-semibold sm:ml-auto sm:min-w-56">{pending || state.done ? "Guardando…" : "Acepto"}</Button>
  </form>;
}
