"use client";

import { Eye, EyeOff, Utensils } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { destinationFor } from "@/lib/auth/roles";
import { getErrorMessage } from "@/lib/errors";

const LOCAL_CODE_KEY = "sirvo.localCode";

export default function IngresarPage() {
  const router = useRouter();
  const [localCode, setLocalCode] = useState<string | null>(null);
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    // El código del local se pide una sola vez por dispositivo.
    queueMicrotask(() => setLocalCode(localStorage.getItem(LOCAL_CODE_KEY) ?? ""));
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = String(form.get("localCode") ?? localCode ?? "").trim().toUpperCase();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ localCode: code, phone: form.get("phone"), pin: form.get("pin") }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        // El servidor no dice qué dato falló (no revela si el celular existe): se nombran los tres.
        setError(result.code === "pin_invalid" ? "Código del local, celular o PIN incorrectos." : getErrorMessage(result.code ?? "unknown"));
        return;
      }
      localStorage.setItem(LOCAL_CODE_KEY, code);
      // replace: el gesto de volver no regresa al ingreso con la sesión ya abierta.
      router.replace(result.mustChangePin ? "/ingresar/cambiar-pin" : destinationFor(result.roles));
    } catch {
      setError(getErrorMessage("network"));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-12 pb-6">
      <div className="flex flex-col items-center text-center">
        <span className="mb-4 flex size-20 items-center justify-center rounded-full bg-brand/10 text-brand-strong">
          <Utensils aria-hidden="true" className="size-9" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Ingresar</h1>
        <p className="mt-1 text-sm text-ink-muted">Acceso para el personal</p>
      </div>
      {localCode !== null && (
        <form onSubmit={onSubmit} className="mt-8 flex flex-1 flex-col">
          <div className="my-auto grid gap-5 rounded-2xl border border-border bg-surface p-5">
            {localCode !== "" && (
              <p className="flex items-center justify-between gap-2 text-[13px] text-ink-muted">
                <span>Local <span className="font-bold tracking-widest text-ink">{localCode}</span></span>
                <button type="button" onClick={() => { localStorage.removeItem(LOCAL_CODE_KEY); setLocalCode(""); }}
                  className="-mr-2 min-h-11 px-2 font-semibold text-brand-strong underline underline-offset-4">Cambiar</button>
              </p>
            )}
            {localCode === "" && (
              <div className="grid gap-2">
                <Label htmlFor="localCode" className="text-[13px] font-semibold text-ink-muted">Código del local</Label>
                <Input id="localCode" name="localCode" required maxLength={6} autoCapitalize="characters" className="h-13 rounded-xl bg-bg text-base uppercase tracking-widest" />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="phone" className="text-[13px] font-semibold text-ink-muted">Número de celular</Label>
              <div className="flex h-13 items-center rounded-xl border border-input bg-bg px-3.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50">
                {/* Bandera de Bolivia: sus colores son fijos, no tokens de la marca. */}
                <svg aria-hidden="true" viewBox="0 0 20 14" className="mr-1.5 h-3.5 w-5 shrink-0 rounded-[2px]">
                  <path fill="#D52B1E" d="M0 0h20v5H0z" /><path fill="#FCD116" d="M0 4.67h20v5H0z" /><path fill="#007934" d="M0 9.33h20V14H0z" />
                </svg>
                <span aria-hidden="true" className="pr-3 text-[13px] font-semibold text-ink">+591</span>
                <span aria-hidden="true" className="mr-3 h-5 w-px bg-border" />
                <input id="phone" name="phone" required inputMode="numeric" pattern="\d{8}" maxLength={8} autoComplete="tel-national" placeholder="77012345"
                  className="w-full bg-transparent text-base tracking-wide text-ink outline-none placeholder:text-ink-muted/60" />
              </div>
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="pin" className="text-[13px] font-semibold text-ink-muted">PIN</Label>
                <button type="button" aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"} onClick={() => setShowPin((v) => !v)}
                  className="-mr-2 flex size-11 items-center justify-center rounded-full text-ink-muted hover:text-brand-strong">
                  {showPin ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
                </button>
              </div>
              <Input id="pin" name="pin" required inputMode="numeric" pattern="\d{4,6}" maxLength={6} type={showPin ? "text" : "password"} autoComplete="current-password"
                placeholder="••••" className="h-14 rounded-xl bg-bg text-center text-xl font-bold tracking-[0.5em]" />
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
          </div>
          <div className="flex flex-col gap-3.5 pt-8">
            <Button type="submit" disabled={pending} className="h-13 w-full rounded-2xl text-[15px] font-semibold">{pending ? "Ingresando…" : "Ingresar"}</Button>
            <p className="text-center text-[13px] text-ink-muted">¿Eres nuevo u olvidaste tu PIN? Pídeselo al encargado del local.</p>
            <Link href="/admin/ingresar" className="text-center text-[13px] font-semibold text-brand-strong underline underline-offset-4">Soy el dueño</Link>
          </div>
        </form>
      )}
    </main>
  );
}
