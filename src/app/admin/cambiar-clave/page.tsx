"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthPage, authButton, authField } from "../auth-card";
import { useActionForm } from "@/lib/use-action-form";
import { label } from "../styles";
import { changePassword, type PasswordState } from "./actions";

export default function ChangePasswordPage() {
  const { state, pending, form } = useActionForm<PasswordState>(changePassword, { error: null });
  // Navegación completa: el router del cliente conserva la redirección previa de /admin a esta página.
  useEffect(() => { if (state.done) window.location.replace("/admin"); }, [state.done]);
  return <AuthPage title="Crea una contraseña nueva" description="Cambia la contraseña temporal para continuar.">
    <form {...form} className="mt-8 flex flex-1 flex-col">
      <div className="grid gap-5 rounded-2xl border border-border bg-surface p-5">
        <div className="grid gap-2"><Label htmlFor="password" className={label}>Nueva contraseña</Label><Input id="password" name="password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required aria-describedby="hint" className={authField} /></div>
        <div className="grid gap-2"><Label htmlFor="confirm" className={label}>Confirma la contraseña</Label><Input id="confirm" name="confirm" type="password" minLength={12} maxLength={128} autoComplete="new-password" required className={authField} /></div>
        <p id="hint" className="text-[13px] text-ink-muted">Usa al menos 12 caracteres.</p>
        {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
      </div>
      <div className="mt-auto pt-8"><Button type="submit" disabled={pending || state.done} className={authButton}>{pending ? "Guardando…" : "Guardar contraseña"}</Button></div>
    </form>
  </AuthPage>;
}
