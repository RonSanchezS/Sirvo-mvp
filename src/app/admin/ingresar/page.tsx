"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/password-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { AuthPage, authButton, authField } from "../auth-card";
import { useActionForm } from "@/lib/use-action-form";

import { label } from "../styles";
import { type LoginState, loginOwner } from "./actions";

export default function AdminIngresarPage() {
  // Con contraseña errada se conserva el correo escrito.
  const { state, pending, form } = useActionForm<LoginState>(loginOwner, { error: null });

  return (
    <AuthPage title="Ingresar a Sirvo" description="Acceso para el dueño del local">
      <form {...form} className="mt-8 flex flex-1 flex-col">
        <div className="grid gap-5 rounded-2xl border border-border bg-surface p-5">
          <div className="grid gap-2">
            <Label htmlFor="email" className={label}>Correo</Label>
            <Input id="email" name="email" type="email" required autoComplete="email" className={authField} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password" className={label}>Contraseña</Label>
            <PasswordInput id="password" name="password" required autoComplete="current-password" className={authField} />
          </div>
          <Link href="/admin/recuperar" className="-my-2 flex min-h-12 items-center text-[13px] font-semibold text-brand-strong underline underline-offset-4">Olvidé mi contraseña</Link>
          {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
        </div>
        <div className="mt-auto flex flex-col gap-3.5 pt-8">
          <Button type="submit" disabled={pending} className={authButton}>{pending ? "Ingresando…" : "Ingresar"}</Button>
          <Link href="/ingresar" className="flex min-h-12 items-center justify-center text-[13px] font-semibold text-brand-strong underline underline-offset-4">Soy del personal</Link>
        </div>
      </form>
    </AuthPage>
  );
}
