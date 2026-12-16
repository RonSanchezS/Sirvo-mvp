"use client";

import { useActionState, useEffect } from "react";

import { Button } from "@/components/ui/button";

import { acceptTerms, type TermsState } from "./actions";

export function AcceptForm() {
  const [state, action, pending] = useActionState<TermsState>(acceptTerms, { error: null });
  // Navegación completa: evita la caché del router del cliente (igual que en cambiar-clave).
  useEffect(() => { if (state.done) window.location.replace("/admin"); }, [state.done]);
  return <form action={action} className="mt-6 grid gap-4">
    {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending || state.done} className="h-13 rounded-lg text-[15px] font-semibold sm:ml-auto sm:min-w-56">Acepto</Button>
  </form>;
}
