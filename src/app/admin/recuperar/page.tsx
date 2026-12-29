"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActionForm } from "@/lib/use-action-form";

import { AuthPage, authButton, authField } from "../auth-card";
import { label } from "../styles";
import { type RecoveryState, requestRecovery } from "./actions";

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const { state, pending, form } = useActionForm<RecoveryState>(requestRecovery, { error: null });

  return (
    <AuthPage title="Recupera tu contraseña" description="Te enviamos un enlace al correo del dueño.">
      <form {...form} className="mt-8 flex flex-1 flex-col">
        <div className="grid gap-5 rounded-2xl border border-border bg-surface p-5">
          <div className="grid gap-2">
            <Label htmlFor="email" className={label}>Correo</Label>
            <Input id="email" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={authField} />
          </div>
          {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
          {state.done && <p role="status" className="text-sm text-ink">Si ese correo tiene una cuenta, recibirás un enlace que vence en 1 hora. Revisa también el correo no deseado. Si no llega, escribe a Sirvo.</p>}
        </div>
        <div className="mt-auto flex flex-col gap-3.5 pt-8">
          <Button type="submit" disabled={pending} className={authButton}>{pending ? "Enviando…" : state.done ? "Enviar otra vez" : "Enviar enlace"}</Button>
          <Link href="/admin/ingresar" className="flex min-h-12 items-center justify-center text-[13px] font-semibold text-brand-strong underline underline-offset-4">Volver a ingresar</Link>
        </div>
      </form>
    </AuthPage>
  );
}
