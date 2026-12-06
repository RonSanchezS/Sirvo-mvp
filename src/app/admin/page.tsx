import Link from "next/link";
import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";
import { subscriptionNotice, type SubscriptionStatus } from "@/lib/subscription";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function Panel() {
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  const { data: status } = local ? await client.rpc("admin_subscription_status", { p_local: local.id }) : { data: null };
  const notice = subscriptionNotice(status as SubscriptionStatus | null);
  return <>{notice && (
    // CA-05: las escrituras ya las rechaza el servidor (require_writable); este aviso solo explica por qué.
    <section aria-label="Suscripción" className={`mb-4 rounded-card border p-4 text-ink ${notice.blocked ? "border-brand-strong bg-surface font-semibold" : "border-brand bg-surface"}`}>
      <p>{notice.text}</p>
    </section>
  )}<h1 className="text-2xl font-semibold text-ink">Panel</h1><Link href="/admin/ajustes" className="mt-4 inline-block text-sm underline">Ajustes del local</Link><Link href="/admin/personal" className="mt-4 ml-4 inline-block text-sm underline">Personal</Link><Link href="/admin/mesas" className="mt-4 ml-4 inline-block text-sm underline">Mesas</Link><Link href="/admin/catalogo" className="mt-4 ml-4 inline-block text-sm underline">Catálogo</Link><Link href="/admin/disponibilidad" className="mt-4 ml-4 inline-block text-sm underline">Disponibilidad</Link><Link href="/admin/reporte" className="mt-4 ml-4 inline-block text-sm underline">Reporte</Link></>;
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
