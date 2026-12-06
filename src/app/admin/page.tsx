import Link from "next/link";
import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";

async function Panel() {
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  return <><h1 className="text-2xl font-semibold text-ink">Panel</h1><Link href="/admin/ajustes" className="mt-4 inline-block text-sm underline">Ajustes del local</Link><Link href="/admin/personal" className="mt-4 ml-4 inline-block text-sm underline">Personal</Link><Link href="/admin/mesas" className="mt-4 ml-4 inline-block text-sm underline">Mesas</Link><Link href="/admin/catalogo" className="mt-4 ml-4 inline-block text-sm underline">Catálogo</Link><Link href="/admin/disponibilidad" className="mt-4 ml-4 inline-block text-sm underline">Disponibilidad</Link><Link href="/admin/reporte" className="mt-4 ml-4 inline-block text-sm underline">Reporte</Link></>;
}

export default function AdminPage() {
  return (
    <main className="p-6">
      <Suspense>
        <Panel />
      </Suspense>
    </main>
  );
}
