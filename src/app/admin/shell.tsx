import { Store } from "lucide-react";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

import { SignOutButton } from "@/components/sign-out-button";
import { SkeletonList } from "@/components/ui/skeleton";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { AdminNav } from "./nav";

/** Solo muestra el nombre; cada página valida el rol por su cuenta. */
async function LocalName() {
  await connection();
  const client = await createServerSupabaseClient();
  const { data: own } = await client.from("local_manager_settings_v").select("id").limit(1).maybeSingle();
  if (!own) return null;
  const { data: local } = await client.from("locals").select("name").eq("id", own.id).maybeSingle();
  return local && <span className="flex min-w-0 items-center gap-2 rounded-lg bg-bg px-3 py-2 text-[13px] font-semibold text-ink lg:bg-surface lg:px-4">
    <Store aria-hidden="true" className="size-5 shrink-0 text-brand-strong" /><span className="truncate">{local.name}</span></span>;
}

/** Mientras carga una página del panel: forma del contenido en vez de un área en blanco. */
export function AdminLoading() {
  return <div className="mt-6"><SkeletonList label="Cargando…" rows={3} itemClassName="h-24" /></div>;
}

/** Marco del panel del local (Stitch 547aaab0…): barra lateral en escritorio, fila de accesos en el celular. */
export function AdminShell({ active, title, description, children }: {
  active: string; title?: string; description?: string; children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="flex h-16 items-center justify-between gap-3 bg-surface px-4 lg:fixed lg:inset-x-0 lg:top-0 lg:z-30 lg:justify-start lg:gap-0 lg:border-b lg:border-border lg:bg-bg lg:p-0">
        <div className="flex shrink-0 items-center gap-2 lg:h-full lg:w-64 lg:border-r lg:border-border lg:bg-surface lg:px-6">
          <span className="flex size-9 items-center justify-center rounded-lg bg-brand-strong text-xl font-semibold text-surface">S</span>
          <span>
            <span className="block text-lg leading-none font-bold tracking-tight text-brand-strong">Sirvo</span>
            <span className="mt-0.5 block text-[11px] font-bold tracking-wider text-ink-muted uppercase">Panel del local</span>
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-2 lg:flex-1 lg:px-6">
          <Suspense><LocalName /></Suspense>
          <SignOutButton to="/admin/ingresar" className="ml-auto shrink-0" label="Salir" />
        </div>
      </header>
      <aside className="border-b border-border bg-surface lg:fixed lg:top-16 lg:bottom-0 lg:w-64 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <AdminNav active={active} />
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:ml-64 lg:pt-22">
        {title && <>
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
        </>}
        {children}
      </main>
    </div>
  );
}
