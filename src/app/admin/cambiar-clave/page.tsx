"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, type PasswordState } from "./actions";

export default function ChangePasswordPage() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePassword, { error: null });
  return <main className="mx-auto w-full max-w-sm p-6">
    <h1 className="text-2xl font-semibold text-ink">Crea una contraseña nueva</h1>
    <p className="mt-2 text-sm text-ink-muted">Cambia la contraseña temporal para continuar.</p>
    <form action={action} className="mt-6 grid gap-4">
      <div className="grid gap-2"><Label htmlFor="password">Nueva contraseña</Label><Input id="password" name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required className="min-h-12" /></div>
      <div className="grid gap-2"><Label htmlFor="confirm">Confirma la contraseña</Label><Input id="confirm" name="confirm" type="password" minLength={12} maxLength={128} autoComplete="new-password" required className="min-h-12" /></div>
      {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
      <Button type="submit" disabled={pending} className="min-h-12">Guardar contraseña</Button>
    </form>
  </main>;
}