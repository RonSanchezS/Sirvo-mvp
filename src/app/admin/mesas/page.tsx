import { ChevronDown, Info, Nfc, Printer } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { tableUrl } from "@/lib/tables";

import { AdminShell, AdminLoading } from "../shell";
import { btn, card, cardBar, columns, summaryRow } from "../styles";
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
  const guide = <details open={!tables?.length} className={`${card} group mt-6 text-sm text-ink`}>
    <summary className={`${summaryRow} min-h-12 px-4 font-semibold`}>
      <Info aria-hidden className="size-5 text-brand-strong" /><span className="flex-1">Cómo crear tus mesas</span>
      <ChevronDown aria-hidden className="size-5 text-ink-muted transition-transform group-open:rotate-180" />
    </summary>
    <ol className="grid list-decimal gap-1 pr-4 pb-4 pl-9">
      <li>Crea las mesas por números: «Desde 1, Hasta 10» crea diez de una vez.</li>
      <li>Imprime sus QR y pega cada uno en su mesa.</li>
      <li>Las zonas son opcionales. Úsalas para agrupar mesas (Salón, Terraza) o para repartirlas entre meseros.</li>
    </ol>
  </details>;
  return <>{guide}<div className={columns}>
    <div className="grid gap-6">
      <section className={`${card} p-4`}>
        <h2 className="text-lg font-semibold text-ink">Crear mesas</h2>
        <BulkForm zones={zones ?? []} />
      </section>
      <section className={`${card} p-4`}>
        <h2 className="text-lg font-semibold text-ink">Zonas (opcional)</h2>
        <ZoneForm />
        <ul className="mt-3 grid gap-1">{(zones ?? []).map((z) => <ZoneRow key={z.id} zone={z} />)}</ul>
      </section>
    </div>

    <section className={`${card} min-w-0 overflow-hidden`}>
      <div className={cardBar}>
        <h2 className="text-lg font-semibold text-ink">Mesas</h2>
        {(tables ?? []).length > 0 && <Link href="/admin/mesas/imprimir" target="_blank" className={`${btn} inline-flex items-center gap-2 border border-border bg-surface text-ink hover:bg-bg`}>
          <Printer aria-hidden className="size-4" />Imprimir todos los QR</Link>}
      </div>
      <details className="group border-b border-border text-sm text-ink">
        <summary className={`${summaryRow} min-h-12 px-4 text-[13px] font-semibold text-ink-muted hover:bg-bg`}>
          <Nfc aria-hidden className="size-4" /><span className="flex-1">Cómo grabar la etiqueta NFC</span>
          <ChevronDown aria-hidden className="size-5 transition-transform group-open:rotate-180" />
        </summary>
        <ol className="list-decimal pr-4 pl-9">
          <li>Pulsa «Copiar URL NFC» en la mesa.</li>
          <li>En una app de grabación NFC (por ejemplo NFC Tools), elige escribir un registro de tipo URL y pega la dirección.</li>
          <li>Acerca la etiqueta al celular hasta que confirme la grabación.</li>
          <li>Acércala de nuevo para comprobar que abre la mesa correcta y pégala en ella.</li>
        </ol>
        <p className="mt-2 px-4 pb-4">Si rotas el NFC, vuelve a grabar la etiqueta: la anterior deja de servir.</p>
      </details>
      {!tables?.length && <p className="p-4 text-sm text-ink-muted">Aún no hay mesas. Créalas en «Crear mesas»: no necesitas zonas.</p>}
      <ul>
        {(tables ?? []).map((t) => <TableRow key={t.id} zones={zones ?? []}
          t={{ id: t.id, number: t.number, zoneId: t.zone_id, active: t.active, nfcUrl: tableUrl(base, t.nfc_token) }} />)}
      </ul>
    </section>
  </div></>;
}

export default function MesasPage() {
  return <AdminShell active="/admin/mesas" title="Mesas y zonas" description="Crea tus mesas, ordénalas por zona e imprime sus códigos QR.">
    <Suspense fallback={<AdminLoading />}><Mesas /></Suspense>
  </AdminShell>;
}
