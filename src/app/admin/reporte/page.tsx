import { Suspense } from "react";
import { connection } from "next/server";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRoles } from "@/lib/auth/staff";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { businessDay, isValidRange, type Report } from "@/lib/report";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminShell, AdminLoading } from "../shell";
import { btn, card, cardBar, inp, label } from "../styles";

const cells = "tabular-nums [&_td]:h-12 [&_td]:px-2 [&_th]:px-2 [&_th]:text-[11px] [&_th]:font-bold [&_th]:tracking-wider [&_th]:text-ink-muted [&_th]:uppercase sm:[&_td]:px-4 sm:[&_th]:px-4";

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
    <form method="get" className={`${card} mt-6 grid grid-cols-2 items-end gap-3 p-4 sm:flex`}>
      <div className="grid min-w-0 gap-2 sm:w-44"><Label htmlFor="desde" className={label}>Desde</Label>
        <Input id="desde" name="desde" type="date" defaultValue={from} required className={inp} /></div>
      <div className="grid min-w-0 gap-2 sm:w-44"><Label htmlFor="hasta" className={label}>Hasta</Label>
        <Input id="hasta" name="hasta" type="date" defaultValue={to} required className={inp} /></div>
      <Button type="submit" className={`${btn} col-span-2`}>Ver reporte</Button>
    </form>
    <p className="mt-2 text-[13px] text-ink-muted">Cada día operativo empieza a la hora de cierre del local. Hasta 92 días.</p>

    {error || !report ? (
      <p role="alert" className="mt-4 text-sm text-brand-strong">
        {error?.code === "P0001" ? getErrorMessage(error.message) : "No pudimos cargar el reporte. Intenta de nuevo."}
      </p>
    ) : report.days.length === 0 ? (
      <p role="status" className={`${card} mt-6 p-4 text-sm text-ink-muted`}>No hay ventas entre el {dmy(from)} y el {dmy(to)}.</p>
    ) : <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-2">
      <section aria-labelledby="por-dia" className={`${card} overflow-hidden`}>
        <div className={cardBar}><h2 id="por-dia" className="text-lg font-semibold text-ink">Ventas por día</h2></div>
        <Table className={cells}>
          <TableCaption className="sr-only">Pedidos enviados, ítems vendidos y total por día operativo</TableCaption>
          <TableHeader><TableRow>
            <TableHead>Día</TableHead><TableHead className="text-right">Pedidos</TableHead>
            <TableHead className="text-right">Ítems</TableHead><TableHead className="text-right">Total</TableHead>
          </TableRow></TableHeader>
          <TableBody>{report.days.map((d) => <TableRow key={d.day}>
            <TableCell>{dmy(d.day)}</TableCell><TableCell className="text-right">{d.orders}</TableCell>
            <TableCell className="text-right">{d.items}</TableCell><TableCell className="text-right font-bold">{formatBs(d.total_cents)}</TableCell>
          </TableRow>)}</TableBody>
          {report.days.length > 1 && <TableFooter><TableRow>
            <TableHead scope="row">Total del rango</TableHead>
            <TableCell className="text-right font-bold">{report.days.reduce((n, d) => n + d.orders, 0)}</TableCell>
            <TableCell className="text-right font-bold">{report.days.reduce((n, d) => n + d.items, 0)}</TableCell>
            <TableCell className="text-right font-bold">{formatBs(report.days.reduce((n, d) => n + d.total_cents, 0))}</TableCell>
          </TableRow></TableFooter>}
        </Table>
      </section>
      <section aria-labelledby="top" className={`${card} overflow-hidden`}>
        <div className={cardBar}><h2 id="top" className="text-lg font-semibold text-ink">Platos más vendidos</h2></div>
        <Table className={cells}>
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
    </div>}
  </>;
}

async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  return <Reporte {...await searchParams} />;
}

export default function ReportePage(props: { searchParams: Promise<Params> }) {
  return <AdminShell active="/admin/reporte" title="Reporte" description="Ventas por día operativo y platos más vendidos.">
    <Suspense fallback={<AdminLoading />}><Page {...props} /></Suspense>
  </AdminShell>;
}
