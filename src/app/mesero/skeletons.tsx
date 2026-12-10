import { Skeleton } from "@/components/ui/skeleton";

/** Grilla de mesas mientras llega la primera lectura del salón (M1). */
export function FloorSkeleton() {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Cargando el salón…</span>
      <Skeleton className="h-7 w-28 rounded-full" />
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}
      </div>
    </div>
  );
}

/** Cabecera, pestañas y salón mientras el servidor lee turno y personal (fallback del Suspense). */
export function MeseroSkeleton() {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-12 w-36 rounded-full" />
      </div>
      <Skeleton className="h-6 w-20 rounded-full" />
      <Skeleton className="h-[58px] rounded-lg" />
      <FloorSkeleton />
    </>
  );
}
