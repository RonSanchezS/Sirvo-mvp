"use client";

import { ArrowRight, Eye, EyeOff, Info, Lock, ShieldCheck } from "lucide-react";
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
  const [showPin, setShowPin] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPin = form.get("newPin");
    const confirmPin = form.get("confirmPin");
    if (newPin !== confirmPin) {
      setError(getErrorMessage("pin_mismatch"));
      return;
    }
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/pin/cambiar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ newPin, confirmPin }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(getErrorMessage(result.code ?? "unknown"));
        return;
      }
      router.replace(destinationFor(result.roles));
    } catch {
      setError(getErrorMessage("network"));
    } finally {
      setPending(false);
    }
  }

  const label = "text-[13px] font-semibold text-ink";
  const field = "h-14 rounded-xl bg-bg text-center text-xl font-bold tracking-[0.5em]";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pt-6 pb-6">
      <span className="flex items-center gap-1.5 self-center rounded-full border border-border bg-surface px-3 py-1 text-[11px] font-bold tracking-wider text-ink-muted uppercase">
        <span aria-hidden="true" className="size-2 rounded-full bg-success" />Primer acceso · Seguridad
      </span>
      <div className="pt-6 pb-4">
        <span className="mb-2 inline-flex size-12 items-center justify-center rounded-xl bg-brand/10 text-brand-strong">
          <ShieldCheck aria-hidden="true" className="size-7" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Crea tu nuevo PIN</h1>
        <p className="mt-1.5 text-sm text-ink-muted">Por seguridad, define un PIN personal antes de empezar tu turno.</p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-1 flex-col">
        <div className="flex flex-col gap-4">
          <div className="grid gap-2 rounded-xl border border-border bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="newPin" className={label}>PIN nuevo <span className="text-[11px] font-bold text-brand-strong">(4 a 6 dígitos)</span></Label>
              <button type="button" aria-label={showPin ? "Ocultar PIN" : "Ver PIN"} onClick={() => setShowPin((v) => !v)}
                className="-my-3 -mr-2 flex min-h-12 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-ink-muted hover:text-brand-strong">
                {showPin ? <EyeOff aria-hidden="true" className="size-[18px]" /> : <Eye aria-hidden="true" className="size-[18px]" />}{showPin ? "Ocultar" : "Ver"}
              </button>
            </div>
            <Input id="newPin" name="newPin" type={showPin ? "text" : "password"} required inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="new-password" placeholder="••••" className={field} />
            <Label htmlFor="confirmPin" className={`${label} mt-2`}>Repite el PIN nuevo</Label>
            <Input id="confirmPin" name="confirmPin" type={showPin ? "text" : "password"} required inputMode="numeric" pattern="\d{4,6}" maxLength={6} autoComplete="new-password" placeholder="••••" className={field} />
          </div>
          <ul className="grid gap-2.5 rounded-xl border border-border bg-surface p-4 text-[13px] text-ink">
            {/* Reglas, no validación en vivo: un check verde antes de escribir parecería que ya se cumplen. */}
            <li className="flex items-center gap-2"><Info aria-hidden="true" className="size-[18px] shrink-0 text-ink-muted" />De 4 a 6 dígitos numéricos</li>
            <li className="flex items-center gap-2"><Info aria-hidden="true" className="size-[18px] shrink-0 text-ink-muted" />Ni repetido ni secuencial (evita 1234, 0000 o 4321)</li>
          </ul>
          {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
        </div>
        <div className="mt-auto flex flex-col gap-2 pt-6">
          <Button type="submit" disabled={pending} className="h-13 w-full gap-2 rounded-xl text-[15px] font-semibold">
            {pending ? "Guardando…" : "Guardar PIN"} <ArrowRight aria-hidden="true" className="size-5" />
          </Button>
          <p className="py-2 text-center text-[13px] text-ink-muted">¿Problemas con tu PIN? Pídele ayuda al encargado del local.</p>
          <p className="flex items-center justify-center gap-1.5 text-[11px] text-ink-muted">
            <Lock aria-hidden="true" className="size-3.5" /> Tu PIN es personal: no lo compartas.
          </p>
        </div>
      </form>
    </main>
  );
}
