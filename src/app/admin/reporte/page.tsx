import { Suspense } from "react";
import { connection } from "next/server";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRoles } from "@/lib/auth/staff";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { businessDay, isValidRange, type Report } from "@/lib/report";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type Params = { desde?: string; hasta?: string };

const dmy = (iso: string) => iso.split("-").reverse().join("/");

async function Reporte({ desde, hasta }: Params) {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: local } = await client.from("local_manager_settings_v").select("id, timezone, day_close_time").limit(1).maybeSingle();
  if (!local) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;

  // Por defecto, el día operativo en curso (D15).
  const today = businessDay(new Date(), local.timezone, String(local.day_close_time));
  const from = desde || today;
  const to = hasta || today;
  const valid = isValidRange(from, to);
  const { data, error } = valid
    ? await client.rpc("report_basic", { p_local: local.id, p_from: from, p_to: to })
    : { data: null, error: { code: "P0001", message: "invalid_range" } };
  const report = data as Report | null;

  return <>
    <form method="get" className="mt-4 grid grid-cols-2 items-end gap-3">
      <div className="grid gap-2"><Label htmlFor="desde">Desde</Label>
        <Input id="desde" name="desde" type="date" defaultValue={from} required className="min-h-12" /></div>
      <div className="grid gap-2"><Label htmlFor="hasta">Hasta</Label>
        <Input id="hasta" name="hasta" type="date" defaultValue={to} required className="min-h-12" /></div>
      <Button type="submit" className="col-span-2 min-h-12">Ver reporte</Button>
    </form>
    <p className="mt-2 text-sm text-ink-muted">Cada día operativo empieza a la hora de cierre del local. Hasta 92 días.</p>

    {error || !report ? (
      <p role="alert" className="mt-4 text-sm text-brand-strong">
        {error?.code === "P0001" ? getErrorMessage(error.message) : "No pudimos cargar el reporte. Intenta de nuevo."}
      </p>
    ) : report.days.length === 0 ? (
      <p role="status" className="mt-6 text-ink-muted">No hay ventas entre el {dmy(from)} y el {dmy(to)}.</p>
    ) : <>
      <section aria-labelledby="por-dia" className="mt-6">
        <h2 id="por-dia" className="text-lg font-medium text-ink">Ventas por día</h2>
        <Table className="mt-2">
          <TableCaption className="sr-only">Pedidos enviados, ítems vendidos y total por día operativo</TableCaption>
          <TableHeader><TableRow>
            <TableHead>Día</TableHead><TableHead className="text-right">Pedidos</TableHead>
            <TableHead className="text-right">Ítems</TableHead><TableHead className="text-right">Total</TableHead>
          </TableRow></TableHeader>
          <TableBody>{report.days.map((d) => <TableRow key={d.day}>
            <TableCell>{dmy(d.day)}</TableCell><TableCell className="text-right">{d.orders}</TableCell>
            <TableCell className="text-right">{d.items}</TableCell><TableCell className="text-right">{formatBs(d.total_cents)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </section>
      <section aria-labelledby="top" className="mt-6">
        <h2 id="top" className="text-lg font-medium text-ink">Platos más vendidos</h2>
        <Table className="mt-2">
          <TableCaption className="sr-only">Hasta 10 platos ordenados por cantidad vendida</TableCaption>
          <TableHeader><TableRow>
            <TableHead>#</TableHead><TableHead>Plato</TableHead><TableHead className="text-right">Cantidad</TableHead>
          </TableRow></TableHeader>
          <TableBody>{report.top.map((t, i) => <TableRow key={t.dish_id}>
            <TableCell>{i + 1}</TableCell><TableCell className="whitespace-normal">{t.dish_name}</TableCell>
            <TableCell className="text-right">{t.qty}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </section>
    </>}
  </>;
}

async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <Reporte {...await searchParams} />;
}

export default function ReportePage(props: { searchParams: Promise<Params> }) {
  return <main className="mx-auto w-full max-w-lg p-4">
    <h1 className="text-2xl font-semibold text-ink">Reporte</h1>
    <Suspense><Page {...props} /></Suspense>
  </main>;
}
