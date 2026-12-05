import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";

import { Onboarding } from "./onboarding";

async function Instalar() {
  await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  return <Onboarding />;
}

export default function InstalarPage() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-6 p-6">
      <h1 className="text-2xl font-semibold text-ink">Instala Sirvo y activa los avisos</h1>
      <Suspense>
        <Instalar />
      </Suspense>
    </main>
  );
}
