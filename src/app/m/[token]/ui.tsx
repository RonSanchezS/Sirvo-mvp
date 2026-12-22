"use client";

import { ArrowLeft, Armchair, CircleAlert, RotateCw } from "lucide-react";
import type { ReactNode } from "react";

/** Pill "Mesa N" de los encabezados del comensal (Stitch: badge de mesa). */
export function MesaBadge({ tableNumber }: { tableNumber: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gold px-3 py-1 text-[13px] font-semibold text-ink">
      <Armchair aria-hidden="true" className="size-4" />
      Mesa {tableNumber}
    </span>
  );
}

/** Encabezado fijo de 56 px de las pantallas del comensal: volver, título y mesa. */
export function ScreenHeader({ title, tableNumber, onBack, backLabel = "Volver al menú", children }: {
  title: string; tableNumber?: number; onBack: () => void; backLabel?: string; children?: ReactNode;
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-surface">
      <div className="mx-auto flex h-14 max-w-md items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-1">
          <button type="button" aria-label={backLabel} onClick={onBack}
            className="-ml-2.5 flex size-12 shrink-0 items-center justify-center rounded-full text-ink hover:bg-bg">
            <ArrowLeft aria-hidden="true" className="size-6" />
          </button>
          <h2 className="truncate text-xl font-semibold tracking-tight text-ink">{title}</h2>
        </div>
        {tableNumber !== undefined && <MesaBadge tableNumber={tableNumber} />}
      </div>
      {children}
    </header>
  );
}

/** Error que ocupa la pantalla: QR no válido, sesión o menú que no cargan. Siempre deja una salida: reintentar o pedir ayuda. */
export function ErrorScreen({ message, hint = "Si sigue fallando, pide ayuda al mesero.", retry = true }: {
  message: string; hint?: string; retry?: boolean;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand-strong">
        <CircleAlert aria-hidden="true" className="size-7" />
      </span>
      <p role="alert" className="text-2xl font-bold tracking-tight text-ink">{message}</p>
      <p className="text-base text-ink-muted">{hint}</p>
      {retry && (
        <button type="button" onClick={() => location.reload()}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl border-2 border-brand-strong px-5 text-[15px] font-bold text-brand-strong hover:bg-brand/10">
          <RotateCw aria-hidden="true" className="size-5" />Reintentar
        </button>
      )}
    </main>
  );
}

/** Clases comunes: tarjeta blanca con borde de 1 px (F0.1: bordes en vez de sombras). */
export const CARD = "rounded-card border border-border bg-surface";
export const SECTION_TITLE = "text-lg font-semibold text-ink";
