import { Skeleton } from "@/components/ui/skeleton";

/** Forma de «Bienvenida Mesa N» mientras se inicia la sesión y se une a la mesa (C1). */
export function WelcomeSkeleton() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-between gap-8 px-6 pt-10 pb-6">
      <p role="status" className="sr-only">Cargando…</p>
      <div className="flex w-full flex-col items-center gap-4">
        <Skeleton className="size-20 rounded-full" />
        <Skeleton className="h-7 w-40 rounded-full" />
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
      <div className="flex flex-col items-center">
        <Skeleton className="mb-4 size-14 rounded-full" />
        <Skeleton className="h-8 w-44 rounded-full" />
        <Skeleton className="mt-1 h-6 w-40 rounded-full" />
      </div>
      <div className="flex w-full flex-col gap-4">
        <Skeleton className="h-14 w-full rounded-xl" />
        <Skeleton className="mx-auto h-4 w-60 rounded-full" />
        <Skeleton className="h-8 w-full rounded-full" />
      </div>
    </main>
  );
}

/** Forma de «Menú Digital» mientras llegan categorías y platos (C3). */
export function MenuSkeleton() {
  return (
    <section className="mx-auto flex min-h-dvh max-w-md flex-col" aria-label="Menú">
      <p role="status" className="sr-only">Cargando menú…</p>
      <div className="border-b border-border bg-surface">
        <div className="flex min-h-14 items-center gap-2 px-4 py-1">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="flex flex-col gap-1">
            <Skeleton className="h-3.5 w-28 rounded-full" />
            <Skeleton className="h-3 w-14 rounded-full" />
          </div>
        </div>
        <div className="flex gap-2 px-4 pt-1 pb-2">
          <Skeleton className="h-9 w-20 rounded-full" />
          <Skeleton className="h-9 w-28 rounded-full" />
          <Skeleton className="h-9 w-16 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3 px-4 pt-3">
        <Skeleton className="h-12" />
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[122px]" />)}
      </div>
    </section>
  );
}
