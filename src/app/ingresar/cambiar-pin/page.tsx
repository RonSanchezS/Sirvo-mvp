"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { destinationFor } from "@/lib/auth/roles";
import { getErrorMessage } from "@/lib/errors";

export default function CambiarPinPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/pin/cambiar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPin: form.get("currentPin"), newPin: form.get("newPin") }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(getErrorMessage(result.code ?? "unknown"));
        return;
      }
      router.push(destinationFor(result.roles));
    } catch {
      setError(getErrorMessage("network"));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="text-2xl font-semibold text-ink">Cambia tu PIN</h1>
      <p className="mt-2 text-sm text-ink-muted">Elige un PIN de 4 a 6 dígitos que no sea repetido ni secuencial.</p>
      <form onSubmit={onSubmit} className="mt-6 grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor="currentPin">PIN actual</Label>
          <Input id="currentPin" name="currentPin" type="password" required inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="current-password" className="min-h-12" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="newPin">PIN nuevo</Label>
          <Input id="newPin" name="newPin" type="password" required inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="new-password" className="min-h-12" />
        </div>
        {error && <p role="alert" className="text-sm text-brand-strong">{error}</p>}
        <Button type="submit" disabled={pending} className="min-h-12">Guardar PIN</Button>
      </form>
    </main>
  );
}
