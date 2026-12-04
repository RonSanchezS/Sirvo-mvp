import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { tableUrl } from "@/lib/tables";

import { BulkForm, TableRow, ZoneForm, ZoneRow } from "./form";

async function Mesas() {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) return <p role="alert" className="text-sm text-brand-strong">Falta configurar NEXT_PUBLIC_APP_URL.</p>;
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const [{ data: zones }, { data: tables }] = await Promise.all([
    client.from("zones").select("id, name").eq("local_id", local.id).order("name"),
    client.from("tables").select("id, number, zone_id, active, nfc_token").eq("local_id", local.id).order("number"),
  ]);
  return <>
    <h2 className="mt-6 text-lg font-medium">Zonas</h2>
    <ZoneForm />
    <ul className="mt-4 grid gap-3">{(zones ?? []).map((z) => <ZoneRow key={z.id} zone={z} />)}</ul>

    <h2 className="mt-8 text-lg font-medium">Crear mesas por rango</h2>
    <BulkForm zones={zones ?? []} />

    <div className="mt-8 flex items-center justify-between">
      <h2 className="text-lg font-medium">Mesas</h2>
      {(tables ?? []).length > 0 && <Link href="/admin/mesas/imprimir" target="_blank" className="text-sm underline">Imprimir todos los QR</Link>}
    </div>
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer">Cómo grabar la etiqueta NFC</summary>
      <ol className="mt-2 list-decimal pl-5">
        <li>Pulsa «Copiar URL NFC» en la mesa.</li>
        <li>En una app de grabación NFC (por ejemplo NFC Tools), elige escribir un registro de tipo URL y pega la dirección.</li>
        <li>Acerca la etiqueta al celular hasta que confirme la grabación.</li>
        <li>Acércala de nuevo para comprobar que abre la mesa correcta y pégala en ella.</li>
      </ol>
      <p className="mt-2">Si rotas el NFC, vuelve a grabar la etiqueta: la anterior deja de servir.</p>
    </details>
    <ul className="mt-4 grid gap-3">
      {(tables ?? []).map((t) => <TableRow key={t.id} zones={zones ?? []}
        t={{ id: t.id, number: t.number, zoneId: t.zone_id, active: t.active, nfcUrl: tableUrl(base, t.nfc_token) }} />)}
    </ul>
  </>;
}

export default function MesasPage() {
  return <main className="mx-auto w-full max-w-lg p-6">
    <h1 className="text-2xl font-semibold text-ink">Mesas y zonas</h1>
    <Suspense><Mesas /></Suspense>
  </main>;
}
