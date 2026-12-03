import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";

async function Panel() {
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  return <h1 className="text-2xl font-semibold text-ink">Panel</h1>;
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
