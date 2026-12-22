import { Armchair, BarChart3, Settings, ToggleRight, TriangleAlert, Users, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";
import { subscriptionNotice, type SubscriptionStatus } from "@/lib/subscription";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell, AdminLoading } from "./shell";
import { card } from "./styles";

const SECTIONS = [
  { href: "/admin/mesas", label: "Mesas", text: "Zonas, códigos QR y NFC", icon: Armchair },
  { href: "/admin/catalogo", label: "Catálogo", text: "Categorías, platos y precios", icon: UtensilsCrossed },
  { href: "/admin/disponibilidad", label: "Disponibilidad", text: "Marca lo que se agotó", icon: ToggleRight },
  { href: "/admin/personal", label: "Personal", text: "Cuentas, roles y PIN", icon: Users },
  { href: "/admin/reporte", label: "Reporte", text: "Ventas y platos más vendidos", icon: BarChart3 },
  { href: "/admin/ajustes", label: "Ajustes", text: "Pedidos, horario y QR de cobro", icon: Settings },
];

async function Panel() {
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  const { data: status } = local ? await client.rpc("admin_subscription_status", { p_local: local.id }) : { data: null };
  const notice = subscriptionNotice(status as SubscriptionStatus | null);
  return <>
    {notice && (
      // CA-05: las escrituras ya las rechaza el servidor (require_writable); este aviso solo explica por qué.
      <section aria-label="Suscripción" className={`mt-4 flex items-start gap-3 rounded-lg border bg-surface p-4 text-sm text-ink ${notice.blocked ? "border-brand-strong font-semibold" : "border-brand"}`}>
        <TriangleAlert aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />
        <p>{notice.text}</p>
      </section>
    )}
    <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {SECTIONS.map(({ href, label, text, icon: Icon }) => <li key={href}>
        <Link href={href} className={`${card} flex h-full items-center gap-4 p-4 hover:bg-bg`}>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand-strong"><Icon aria-hidden="true" className="size-5" /></span>
          <span><span className="block text-[15px] font-semibold text-ink">{label}</span> <span className="block text-[13px] text-ink-muted">{text}</span></span>
        </Link>
      </li>)}
    </ul>
  </>;
}

export default function AdminPage() {
  return (
    <AdminShell active="/admin" title="Panel" description="Configura tu local y revisa tus ventas.">
      <Suspense fallback={<AdminLoading />}>
        <Panel />
      </Suspense>
    </AdminShell>
  );
}
