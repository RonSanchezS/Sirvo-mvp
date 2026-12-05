import Link from "next/link";
import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";

import { PushSettings } from "./push-settings";

async function Ajustes() {
  await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  return <PushSettings />;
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
