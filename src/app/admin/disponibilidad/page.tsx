import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell } from "../shell";
import { AvailabilityToggle } from "./toggle";

async function Disponibilidad() {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const [{ data: cats }, { data: dishes }] = await Promise.all([
    client.from("categories").select("id, name").eq("local_id", local.id).order("position"),
    client.from("dishes").select("id, category_id, name, available").eq("local_id", local.id).eq("active", true).order("position"),
  ]);
  if (!dishes?.length) return <p className="mt-4 text-sm text-ink-muted">Aún no hay platos. Créalos en el catálogo.</p>;
  return <>{(cats ?? []).map((c) => {
    const list = dishes.filter((d) => d.category_id === c.id);
    return list.length === 0 ? null : <section key={c.id} className="mt-6">
      <h2 className="text-[11px] font-bold tracking-wider text-ink-muted uppercase">{c.name}</h2>
      <ul className="mt-2 grid gap-2">{list.map((d) => <li key={d.id}><AvailabilityToggle id={d.id} name={d.name} available={d.available} /></li>)}</ul>
    </section>;
  })}</>;
}

export default function DisponibilidadPage() {
  return <AdminShell active="/admin/disponibilidad">
    <div className="mx-auto w-full max-w-lg">
      <h1 className="text-2xl font-bold tracking-tight text-ink">Disponibilidad</h1>
      <p className="mt-1 text-sm text-ink-muted">Marca como agotado lo que se acabó; el comensal ya no podrá pedirlo.</p>
      <Suspense><Disponibilidad /></Suspense>
    </div>
  </AdminShell>;
}
