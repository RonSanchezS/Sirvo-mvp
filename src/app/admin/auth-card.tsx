import { Store } from "lucide-react";
import type { ReactNode } from "react";

export const authField = "h-13 rounded-lg bg-bg text-base md:text-base";
export const authButton = "h-13 w-full rounded-lg text-[15px] font-semibold";

/** Cabecera y ancho de las pantallas de acceso del dueño; sigue a src/app/ingresar/page.tsx. */
export function AuthPage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-12 pb-6">
      <div className="flex flex-col items-center text-center">
        <span className="mb-4 flex size-20 items-center justify-center rounded-full bg-brand/10 text-brand-strong">
          <Store aria-hidden="true" className="size-9" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      {children}
    </main>
  );
}
