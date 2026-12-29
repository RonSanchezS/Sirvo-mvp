"use client";

import Link from "next/link";

import { PasswordInput } from "@/components/password-input";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useActionForm } from "@/lib/use-action-form";

import { authButton, authField } from "../../auth-card";
import { label } from "../../styles";
import { type RecoveryState, setNewPassword } from "../actions";

const link = "flex min-h-12 items-center justify-center text-[13px] font-semibold text-brand-strong underline underline-offset-4";

export function NewPasswordForm({ tokenHash }: { tokenHash: string }) {
  const { state, pending, form } = useActionForm<RecoveryState>(setNewPassword, { error: null });

  if (state.done || !tokenHash) return (
    <div className="mt-8 grid gap-5">
      <p role={state.done ? "status" : "alert"} className="rounded-2xl border border-border bg-surface p-5 text-base text-ink">
        {state.done ? "Contraseña cambiada. Ingresa con la nueva." : "El enlace está incompleto. Ábrelo desde el correo o pide uno nuevo."}</p>
      <Link href={state.done ? "/admin/ingresar" : "/admin/recuperar"} className={buttonVariants({ className: authButton })}>
        {state.done ? "Ingresar" : "Pedir otro enlace"}</Link>
    </div>
  );

  return <form {...form} className="mt-8 flex flex-1 flex-col">
    <input type="hidden" name="token_hash" value={tokenHash} />
    <div className="grid gap-5 rounded-2xl border border-border bg-surface p-5">
      <div className="grid gap-2"><Label htmlFor="password" className={label}>Nueva contraseña</Label><PasswordInput id="password" name="password" minLength={12} maxLength={128} autoComplete="new-password" required aria-describedby="hint" className={authField} /></div>
      <div className="grid gap-2"><Label htmlFor="confirm" className={label}>Confirma la contraseña</Label><PasswordInput id="confirm" name="confirm" minLength={12} maxLength={128} autoComplete="new-password" required className={authField} /></div>
      <p id="hint" className="text-[13px] text-ink-muted">Usa al menos 12 caracteres.</p>
      {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
    </div>
    <div className="mt-auto flex flex-col gap-3.5 pt-8">
      <Button type="submit" disabled={pending} className={authButton}>{pending ? "Guardando…" : "Guardar contraseña"}</Button>
      <Link href="/admin/recuperar" className={link}>Pedir otro enlace</Link>
    </div>
  </form>;
}
