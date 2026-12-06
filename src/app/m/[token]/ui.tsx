import { ArrowLeft, Armchair } from "lucide-react";
import type { ReactNode } from "react";

/** Pill "Mesa N" de los encabezados del comensal (Stitch: badge de mesa). */
export function MesaBadge({ tableNumber }: { tableNumber: number }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-bg px-3 py-1 text-[13px] font-semibold text-ink">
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
          {/* Todas las pantallas con este encabezado son diálogos: el foco entra con ellas. */}
          <button type="button" aria-label={backLabel} onClick={onBack} autoFocus
            className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-bg">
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

/** Clases comunes: tarjeta blanca con borde de 1 px (F0.1: bordes en vez de sombras). */
export const CARD = "rounded-card border border-border bg-surface";
export const SECTION_TITLE = "text-lg font-semibold text-ink";
