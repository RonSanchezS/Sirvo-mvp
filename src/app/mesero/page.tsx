import Link from "next/link";
import { Suspense } from "react";

import { OfflineBanner } from "@/components/offline-banner";
import { requireRoles } from "@/lib/auth/staff";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { PushReminder } from "./push-reminder";
import { StaffNotifications } from "./staff-notifications";

async function Mesero() {
  const roles = await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  const client = await createServerSupabaseClient();
  const { data: claims } = await client.auth.getClaims();
  // auth_user_id no se puede leer con el rol authenticated: se busca la propia fila con el cliente admin y el id ya verificado.
  // shortcut: un solo local por persona (MVP, como /kds).
  const { data: staff } = await createAdminSupabaseClient().from("staff").select("id")
    .eq("auth_user_id", claims?.claims.sub ?? "").eq("active", true).limit(1).maybeSingle();

  return (
    <>
      {staff && <StaffNotifications staffId={staff.id} />}
      <PushReminder />
      <h1 className="text-2xl font-semibold text-ink">Mesero</h1>
      <nav className="flex flex-wrap gap-4">
        <Link href="/mesero/ajustes" className="inline-flex min-h-12 items-center text-base font-semibold text-brand-strong underline">
          Ajustes
        </Link>
        {roles.includes("encargado") && (
          <Link href="/admin" className="inline-flex min-h-12 items-center text-base font-semibold text-brand-strong underline">
            Ir al panel
          </Link>
        )}
      </nav>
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
