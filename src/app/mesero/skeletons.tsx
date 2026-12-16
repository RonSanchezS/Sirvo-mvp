import { Skeleton } from "@/components/ui/skeleton";

import { COLUMN, CONTENT, HEADER } from "./styles";

/** Grilla de mesas mientras llega la primera lectura del salón (M1). */
export function FloorSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Cargando el salón…</span>
      <Skeleton className="h-6 w-28 rounded-full" />
      <div className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-2 sm:grid-cols-[repeat(4,minmax(0,1fr))]">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <Skeleton key={i} className="h-[104px]" />)}
      </div>
    </div>
  );
}

/** Cabecera y salón mientras el servidor lee turno y personal (fallback del Suspense). */
export function MeseroSkeleton() {
  return (
    <>
      <div className={HEADER}>
        <div className={`${COLUMN} flex min-h-16 items-center gap-2 py-2`}>
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="ml-auto h-12 w-28" />
        </div>
      </div>
      <div className={CONTENT}><FloorSkeleton /></div>
    </>
  );
}
