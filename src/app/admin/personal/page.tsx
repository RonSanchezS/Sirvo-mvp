import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { CreateStaffForm, StaffRow } from "./form";

async function Staff() {
  await connection();
  const roles = await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const { data: staff } = await createAdminSupabaseClient().from("staff")
    .select("id, name, phone, active, locked, login_kind, staff_roles(role)")
    .eq("local_id", local.id).order("created_at");
  const isOwner = roles.includes("dueno");
  return <>
    <CreateStaffForm isOwner={isOwner} />
    <ul className="mt-8 grid gap-3">
      {(staff ?? []).map((s) => {
        const r = s.staff_roles.map((x: { role: string }) => x.role);
        // Espejo de la regla de la base: el dueño no se gestiona; el encargado solo lo gestiona el dueño.
        const manageable = s.login_kind === "pin" && !r.includes("dueno") && (isOwner || !r.includes("encargado"));
        return <StaffRow key={s.id} s={{ id: s.id, name: s.name, phone: s.phone, active: s.active, locked: s.locked, roles: r }} manageable={manageable} />;
      })}
    </ul>
  </>;
}

export default function StaffPage() {
  return <main className="mx-auto w-full max-w-lg p-6">
    <h1 className="text-2xl font-semibold text-ink">Personal</h1>
    <Suspense><Staff /></Suspense>
  </main>;
}
