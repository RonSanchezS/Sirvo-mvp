import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/sign-out-button";
import { requireRoles } from "@/lib/auth/staff";

import { PushSettings } from "./push-settings";

async function Ajustes() {
  await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  return (
    <>
      <PushSettings />
      <section aria-labelledby="cuenta" className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
        <h2 id="cuenta" className="text-lg font-semibold text-ink">Tu cuenta</h2>
        <p className="text-base text-ink-muted">Si compartes el celular, cierra la sesión al terminar. Antes cierra tu turno para pasar tus mesas.</p>
        <SignOutButton to="/ingresar" className="self-start border border-border" />
      </section>
    </>
  );
}

export default function AjustesPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 p-6">
      <Link href="/mesero" className="inline-flex min-h-12 items-center text-base font-semibold text-brand-strong underline">
        Volver a Mesas
      </Link>
      <h1 className="text-2xl font-semibold text-ink">Ajustes</h1>
      <Suspense>
        <Ajustes />
      </Suspense>
    </main>
  );
}
