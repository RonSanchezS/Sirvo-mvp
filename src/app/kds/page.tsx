import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";

async function Kds() {
  await requireRoles(["cocina", "encargado", "dueno"]);
  return <h1 className="text-2xl font-semibold text-ink">Cocina</h1>;
}

export default function KdsPage() {
  return (
    <main className="p-6">
      <Suspense>
        <Kds />
      </Suspense>
    </main>
  );
}
