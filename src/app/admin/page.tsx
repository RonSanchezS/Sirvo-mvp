import { ArrowRight, CircleCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";
import { formatBs } from "@/lib/money";
import { businessDay, type Report } from "@/lib/report";
import { subscriptionNotice, type SubscriptionStatus } from "@/lib/subscription";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell, AdminLoading } from "./shell";
import { card } from "./styles";

async function Panel() {
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v")
    .select("id, timezone, day_close_time, qr_payment_image_path, latitude").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="mt-4 text-sm text-brand-strong">No encontramos tu local. Recarga la página o vuelve a ingresar.</p>;
  const today = businessDay(new Date(), local.timezone, local.day_close_time);
  const count = (table: string) => client.from(table).select("id", { count: "exact", head: true }).eq("local_id", local.id);
  const [{ data: status }, report, tables, dishes, staff, open] = await Promise.all([
    client.rpc("admin_subscription_status", { p_local: local.id }),
    client.rpc("report_basic", { p_local: local.id, p_from: today, p_to: today }),
    count("tables").eq("active", true), count("dishes").eq("active", true), count("staff_manager_status_v").eq("active", true),
    count("table_sessions").eq("status", "open"),
  ]);
  const notice = subscriptionNotice(status as SubscriptionStatus | null);
  const day = (report.data as Report | null)?.days[0];
  const stats = [
    { label: "Ventas", value: report.error ? "—" : formatBs(Number(day?.total_cents ?? 0)) },
    { label: "Pedidos", value: report.error ? "—" : day?.orders ?? 0 },
    { label: "Mesas ocupadas", value: open.error ? "—" : `${open.count ?? 0} de ${tables.count ?? 0}` },
  ];
  // Un conteo que falló no se muestra como tarea pendiente.
  const steps = [
    { href: "/admin/catalogo", done: dishes.count !== 0, label: "Agrega tus platos", text: "Categorías, precios y fotos" },
    { href: "/admin/mesas", done: tables.count !== 0, label: "Crea tus mesas", text: "E imprime sus códigos QR" },
    { href: "/admin/personal", done: staff.count === null || staff.count > 1, label: "Crea las cuentas de tu equipo", text: "Meseros, cocina y caja" },
    { href: "/admin/ajustes", done: !!local.qr_payment_image_path, label: "Sube tu QR de cobro", text: "El comensal lo ve al pagar" },
    { href: "/admin/ajustes#ubicacion", done: local.latitude !== null, label: "Guarda la ubicación del local", text: "Opcional: evita pedidos falsos" },
  ];
  const pending = steps.filter((s) => !s.done);
  return <>
    {notice && (
      // CA-05: las escrituras ya las rechaza el servidor (require_writable); este aviso solo explica por qué.
      <section aria-label="Suscripción" className={`mt-4 flex items-start gap-3 rounded-lg border bg-surface p-4 text-sm text-ink ${notice.blocked ? "border-brand-strong font-semibold" : "border-brand"}`}>
        <TriangleAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-strong" />
        <p>{notice.text}</p>
      </section>
    )}
    <section aria-label="Hoy" className="mt-6">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {stats.map((s, i) => <div key={s.label} className={`${card} p-4 ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}>
          <dt className="text-[13px] text-ink-muted">{s.label}</dt>
          <dd className="mt-1 text-2xl font-bold tracking-tight text-ink">{s.value}</dd></div>)}
      </dl>
      {(report.error || open.error) && <p role="alert" className="mt-2 text-sm text-brand-strong">No pudimos leer los datos de hoy. Recarga la página.</p>}
    </section>
    {pending.length > 0 && <section aria-labelledby="pasos" className={`${card} mt-6 overflow-hidden`}>
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h2 id="pasos" className="text-lg font-semibold text-ink">Termina de configurar tu local</h2>
        <span className="flex shrink-0 items-center gap-1 text-[13px] font-semibold text-ink-muted"><CircleCheck aria-hidden className="size-4 text-success" />{steps.length - pending.length} de {steps.length}</span>
      </div>
      <ul>{pending.map((s) => <li key={s.href + s.label} className="border-t border-border first:border-t-0">
        <Link href={s.href} className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-bg">
          <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold text-ink">{s.label}</span><span className="block text-[13px] text-ink-muted">{s.text}</span></span>
          <ArrowRight aria-hidden className="size-5 shrink-0 text-brand-strong" />
        </Link></li>)}</ul>
    </section>}
  </>;
}

export default function AdminPage() {
  return (
    <AdminShell active="/admin" title="Panel" description="Cómo va tu local hoy.">
      <Suspense fallback={<AdminLoading />}>
        <Panel />
      </Suspense>
    </AdminShell>
  );
}
