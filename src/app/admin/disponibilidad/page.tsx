import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
  if (!dishes?.length) return <p className="mt-4 text-sm">Aún no hay platos. Créalos en el catálogo.</p>;
  return <>{(cats ?? []).map((c) => {
    const list = dishes.filter((d) => d.category_id === c.id);
    return list.length === 0 ? null : <section key={c.id} className="mt-5">
      <h2 className="text-lg font-medium">{c.name}</h2>
      <ul className="mt-2 grid gap-2">{list.map((d) => <li key={d.id}><AvailabilityToggle id={d.id} name={d.name} available={d.available} /></li>)}</ul>
    </section>;
  })}</>;
}

export default function DisponibilidadPage() {
  return <main className="mx-auto w-full max-w-lg p-4">
    <h1 className="text-2xl font-semibold text-ink">Disponibilidad</h1>
    <Suspense><Disponibilidad /></Suspense>
  </main>;
}
