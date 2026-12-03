"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { type LoginState, loginOwner } from "./actions";

export default function AdminIngresarPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(loginOwner, { error: null });

  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="text-2xl font-semibold text-ink">Ingreso del dueño</h1>
      <form action={action} className="mt-6 grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">Correo</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" className="min-h-12" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Contraseña</Label>
          <Input id="password" name="password" type="password" required autoComplete="current-password" className="min-h-12" />
        </div>
        {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
        <Button type="submit" disabled={pending} className="min-h-12">Ingresar</Button>
      </form>
    </main>
  );
}
