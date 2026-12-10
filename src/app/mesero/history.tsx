"use client";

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

  if (error) return <p role="alert" className="text-ink">No pudimos cargar el historial. Revisa tu conexión.</p>;
  if (!rows) return <SkeletonList label="Cargando historial…" rows={3} itemClassName="h-[126px]" />;
  if (!rows.length) return <p className="text-ink-muted">Todavía no cerraste mesas en este turno.</p>;

  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.session_id} className={`${CARD} flex min-w-0 flex-col gap-2 p-3`}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-base font-semibold text-ink">Mesa {r.table_number}</span>
            <span className="text-base font-semibold text-ink">{formatBs(r.total_cents)}</span>
          </div>
          <p className="text-sm text-ink-muted">Cerrada a las {hhmm(r.closed_at)}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-sm text-ink">
            <dt>Efectivo</dt><dd className="text-right">{formatBs(r.efectivo_cents)}</dd>
            <dt>QR</dt><dd className="text-right">{formatBs(r.qr_cents)}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}
