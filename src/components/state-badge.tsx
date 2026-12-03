import { BellRing, Ban, CheckCheck, CircleDot, CircleX, Flame, type LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

// Estados de ítem (plan 4.1). Cada uno tiene texto e icono; el color solo refuerza.
export const ITEM_STATES = {
  nuevo: { label: "Nuevo", icon: CircleDot, className: "text-ink" },
  preparando: { label: "Preparando", icon: Flame, className: "text-ink" },
  listo: { label: "Listo", icon: BellRing, className: "border-brand-strong text-brand-strong" },
  entregado: { label: "Entregado", icon: CheckCheck, className: "text-ink" },
  anulado: { label: "Anulado", icon: Ban, className: "text-ink-muted" },
  rechazado: { label: "Rechazado", icon: CircleX, className: "text-ink-muted" },
} satisfies Record<string, { label: string; icon: LucideIcon; className: string }>;

export type ItemState = keyof typeof ITEM_STATES;

export function StateBadge({ state, className }: { state: ItemState; className?: string }) {
  const { label, icon: Icon, className: stateClass } = ITEM_STATES[state];
  return (
    <Badge variant="outline" className={cn("h-7 gap-1.5 px-2.5 text-sm font-semibold", stateClass, className)}>
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </Badge>
  );
}
