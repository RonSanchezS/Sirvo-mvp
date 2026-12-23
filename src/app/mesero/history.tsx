"use client";

import { Armchair, Banknote, CircleSlash, History, QrCode } from "lucide-react";
import { useEffect, useState } from "react";

import { CARD } from "@/app/m/[token]/ui";
import { SkeletonList } from "@/components/ui/skeleton";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";

type Closed = {
  session_id: string; table_number: number; total_cents: number; efectivo_cents: number; qr_cents: number; closed_at: string;
};

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit", hour12: false });

/** F5.6: sesiones cerradas de mi turno abierto. El filtro lo aplica shift_history en la base; sin propina (RN-02). */
export function ShiftHistory({ version }: { version: number }) {
  const [rows, setRows] = useState<Closed[] | null>(null);
  const [error, setError] = useState(false);

  // version sube con cada cambio del salón (p. ej. una mesa que se cierra): se vuelve a leer.
  useEffect(() => {
    let live = true;
    void callRpc<Closed[]>("shift_history").then((r) => {
      if (!live) return;
      setError(!r.ok);
      if (r.ok) setRows(r.data ?? []);
    });
    return () => { live = false; };
  }, [version]);

  if (error) return <p role="alert" className="text-ink">No pudimos cargar el historial: falló la conexión. Vuelve a abrir esta pantalla.</p>;
  if (!rows) return <SkeletonList label="Cargando historial…" rows={3} itemClassName="h-[182px]" />;
  if (!rows.length) {
    return (
      <div className={`${CARD} flex flex-col items-center gap-3 px-4 py-8 text-center`}>
        <span aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-bg text-ink-muted"><History className="size-8" /></span>
        <p className="text-sm text-ink-muted">Todavía no cerraste mesas.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg leading-6 font-semibold text-ink">Historial del turno</h2>
      <dl aria-label="Resumen del turno" className={`${CARD} grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 p-4`}>
        <div className="flex flex-col justify-between gap-1 rounded-lg bg-bg p-3">
          <dt className="flex items-center gap-1 text-[13px] leading-[18px] text-ink-muted"><Armchair aria-hidden="true" className="size-4 shrink-0 text-brand-strong" />Mesas atendidas</dt>
          <dd className="text-2xl leading-[30px] font-bold tracking-tight text-ink">{rows.length}</dd>
        </div>
        <div className="flex flex-col justify-between gap-1 rounded-lg bg-bg p-3">
          <dt className="flex items-center gap-1 text-[13px] leading-[18px] text-ink-muted"><Banknote aria-hidden="true" className="size-4 shrink-0 text-success" />Total cobrado</dt>
          <dd className="text-[15px] leading-[30px] font-bold text-ink">{formatBs(rows.reduce((sum, r) => sum + r.efectivo_cents + r.qr_cents, 0))}</dd>
        </div>
      </dl>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[15px] leading-5 font-semibold text-ink">Cerradas recientemente</h3>
        <span className="text-[13px] font-semibold text-ink-muted">{rows.length} {rows.length === 1 ? "mesa" : "mesas"}</span>
      </div>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.session_id} className={`${CARD} flex min-w-0 flex-col gap-2 p-4`}>
            <div className="flex items-start justify-between gap-2">
              <span className="flex flex-col items-start gap-1">
                <span className="rounded-lg bg-brand/10 px-2.5 py-1 text-[13px] font-bold text-ink">Mesa {r.table_number}</span>
                <span className="text-[13px] text-ink-muted">Cerrada a las {hhmm(r.closed_at)}</span>
              </span>
              <Method efectivo={r.efectivo_cents} qr={r.qr_cents} />
            </div>
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-lg bg-bg p-2 text-[13px] text-ink">
              <dt>Efectivo</dt><dd className="text-right">{formatBs(r.efectivo_cents)}</dd>
              <dt>QR</dt><dd className="text-right">{formatBs(r.qr_cents)}</dd>
            </dl>
            <p className="flex items-center justify-between gap-2 text-ink">
              <span className="text-[13px] text-ink-muted">Consumo</span>
              <span className="text-[15px] font-bold">{formatBs(r.total_cents)}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Method({ efectivo, qr }: { efectivo: number; qr: number }) {
  const [Icon, label] = efectivo > 0 && qr > 0 ? [Banknote, "Cobrado · Mixto"] as const
    : qr > 0 ? [QrCode, "Cobrado · QR"] as const
    : efectivo > 0 ? [Banknote, "Cobrado · Efectivo"] as const : [CircleSlash, "Sin cobros"] as const;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] leading-[14px] font-bold ${efectivo > 0 || qr > 0 ? "bg-success/8 text-success" : "bg-bg text-ink-muted"}`}>
      <Icon aria-hidden="true" className="size-3.5" />{label}
    </span>
  );
}
