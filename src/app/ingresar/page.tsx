"use client";

import { Eye, EyeOff } from "lucide-react";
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
        setError(getErrorMessage(result.code ?? "unknown"));
        return;
      }
      localStorage.setItem(LOCAL_CODE_KEY, code);
      router.push(result.mustChangePin ? "/ingresar/cambiar-pin" : destinationFor(result.roles));
    } catch {
      setError(getErrorMessage("network"));
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-sm p-6">
      <h1 className="text-2xl font-semibold text-ink">Ingresar</h1>
      {localCode !== null && (
        <form onSubmit={onSubmit} className="mt-6 grid gap-4">
          {localCode === "" && (
            <div className="grid gap-2">
              <Label htmlFor="localCode">Código del local</Label>
              <Input id="localCode" name="localCode" required maxLength={6} autoCapitalize="characters" className="min-h-12" />
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor="phone">Celular</Label>
            <Input id="phone" name="phone" required inputMode="numeric" pattern="\d{8}" maxLength={8} autoComplete="tel-national" className="min-h-12" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="pin">PIN</Label>
            <div className="flex gap-2">
              <Input id="pin" name="pin" required inputMode="numeric" pattern="\d{4,6}" maxLength={6} type={showPin ? "text" : "password"} autoComplete="current-password" className="min-h-12" />
              <Button type="button" variant="outline" className="min-h-12 min-w-12" aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"} onClick={() => setShowPin((v) => !v)}>
                {showPin ? <EyeOff /> : <Eye />}
              </Button>
            </div>
          </div>
          {error && <p role="alert" className="text-sm text-brand-strong">{error}</p>}
          <Button type="submit" disabled={pending} className="min-h-12">Ingresar</Button>
          <Link href="/admin/ingresar" className="text-sm text-ink-muted underline">Soy el dueño</Link>
        </form>
      )}
    </main>
  );
}
