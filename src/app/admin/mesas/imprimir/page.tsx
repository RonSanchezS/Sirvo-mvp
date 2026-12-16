import { Suspense } from "react";
import { connection } from "next/server";
import QRCode from "qrcode";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { tableLabel, tableUrl } from "@/lib/tables";

import { PrintButton } from "./print-button";

async function Cards({ only }: { only?: string }) {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const base = process.env.NEXT_PUBLIC_APP_URL;
  if (!base) return <p role="alert">Falta configurar NEXT_PUBLIC_APP_URL.</p>;
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!local) return <p role="alert">No encontramos tu local.</p>;
  let q = client.from("tables").select("id, number, qr_token").eq("local_id", local.id).eq("active", true).order("number");
  if (only) q = q.eq("id", only);
  const { data: tables } = await q;
  // RN-03: corrección de errores M. El SVG lo genera la librería a partir de la URL; no incluye entrada de usuario.
  const cards = await Promise.all((tables ?? []).map(async (t) => ({
    id: t.id, number: t.number,
    svg: await QRCode.toString(tableUrl(base, t.qr_token), { type: "svg", errorCorrectionLevel: "M", margin: 2 }),
  })));
  if (!cards.length) return <p>No hay mesas activas para imprimir.</p>;
  return <ul className="grid grid-cols-2 gap-4 print:gap-2">
    {cards.map((c) => <li key={c.id} className="break-inside-avoid rounded-lg border border-black p-4 text-center" data-testid={`card-${c.number}`}>
      <div className="mx-auto w-full max-w-56 [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: c.svg }} />
      <p className="mt-2 text-2xl font-bold">{tableLabel(c.number)}</p>
    </li>)}
  </ul>;
}

async function Page({ searchParams }: { searchParams: Promise<{ mesa?: string }> }) {
  const { mesa } = await searchParams;
  return <Cards only={mesa} />;
}

export default function PrintPage(props: { searchParams: Promise<{ mesa?: string }> }) {
  return <main className="mx-auto w-full max-w-3xl bg-white p-6 text-black">
    <div className="mb-6 flex items-center justify-between gap-4 border-b border-border pb-4 text-ink print:hidden">
      <div><h1 className="text-2xl font-bold tracking-tight">Tarjetas QR</h1><p className="mt-1 text-sm text-ink-muted">Imprime, recorta y coloca una en cada mesa.</p></div><PrintButton />
    </div>
    <Suspense><Page {...props} /></Suspense>
  </main>;
}
