import Link from "next/link";
import { Suspense } from "react";

import { OfflineBanner } from "@/components/offline-banner";
import { requireRoles } from "@/lib/auth/staff";

async function Mesero() {
  const roles = await requireRoles(["mesero", "cajero", "encargado", "dueno"]);

  return (
    <>
      <h1 className="text-2xl font-semibold text-ink">Mesero</h1>
      {roles.includes("encargado") && (
        <Link href="/admin" className="mt-4 inline-block text-brand-strong underline">
          Ir al panel
        </Link>
      )}
    </>
  );
}

export default function MeseroPage() {
  return (
    <main className="flex flex-col gap-4 p-6">
      <OfflineBanner />
      <Suspense>
        <Mesero />
      </Suspense>
    </main>
  );
}
