import { cn } from "cn";
import type { ComponentProps } from "react";

/** Bloque de carga con la forma del contenido final. Decorativo: siempre aria-hidden. */
function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton" aria-hidden="true"
      className={cn("animate-pulse rounded-card bg-border/60 motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

/** Lista de esqueletos con el texto de carga para lectores de pantalla (el mismo texto que había antes). */
function SkeletonList({ label, rows, itemClassName }: { label: string; rows: number; itemClassName: string }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className={itemClassName} />)}
    </div>
  );
}

export { Skeleton, SkeletonList };
