import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { CopyButton } from "@/components/copy-button";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell, AdminLoading } from "../shell";
import { btn, card, cardBar, columns, kicker } from "../styles";
import { CreateStaffForm, StaffRow } from "./form";

async function Staff() {
  await connection();
  const roles = await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id, staff_code").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const { data: staff } = await createAdminSupabaseClient().from("staff")
    .select("id, name, phone, active, locked, login_kind, staff_roles(role)")
    .eq("local_id", local.id).order("created_at");
  const isOwner = roles.includes("dueno");
  return <div className={columns}>
    <div className="grid gap-6">
      <section className={`${card} p-4`}>
        <h2 className="text-lg font-semibold text-ink">Código del local</h2>
        <p className="mt-1 text-[13px] text-ink-muted">Tu equipo lo escribe la primera vez que ingresa, junto con su celular y su PIN.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="font-mono text-2xl font-bold tracking-widest text-ink">{local.staff_code}</span>
          <CopyButton text={local.staff_code} label="Copiar código" className={btn} />
        </div>
      </section>
      <section className={`${card} p-4`}>
        <h2 className="text-lg font-semibold text-ink">Agregar personal</h2>
        <CreateStaffForm isOwner={isOwner} code={local.staff_code} />
      </section>
    </div>
    <section className={`${card} min-w-0 overflow-hidden`}>
    <div className={cardBar}><h2 className="text-lg font-semibold text-ink">Equipo</h2><span className={kicker}>{(staff ?? []).length} {staff?.length === 1 ? "persona" : "personas"}</span></div>
    <ul>
      {(staff ?? []).map((s) => {
        const r = s.staff_roles.map((x: { role: string }) => x.role);
        // Espejo de la regla de la base: el dueño no se gestiona; el encargado solo lo gestiona el dueño.
        const manageable = s.login_kind === "pin" && !r.includes("dueno") && (isOwner || !r.includes("encargado"));
        return <StaffRow key={s.id} s={{ id: s.id, name: s.name, phone: s.phone, active: s.active, locked: s.locked, roles: r }} manageable={manageable} code={local.staff_code} />;
      })}
    </ul>
    </section>
  </div>;
}

export default function StaffPage() {
  return <AdminShell active="/admin/personal" title="Personal" description="Crea cuentas para tu equipo y administra su acceso.">
    <Suspense fallback={<AdminLoading />}><Staff /></Suspense>
  </AdminShell>;
}
