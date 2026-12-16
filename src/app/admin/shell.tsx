import { Armchair, BookOpen, LayoutDashboard, Settings, ToggleRight, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const NAV = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard },
  { href: "/admin/mesas", label: "Mesas", icon: Armchair },
  { href: "/admin/catalogo", label: "Catálogo", icon: BookOpen },
  { href: "/admin/disponibilidad", label: "Disponibilidad", icon: ToggleRight },
  { href: "/admin/personal", label: "Personal", icon: Users },
  { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
];

/** Marco del panel del local (Stitch 547aaab0…): barra lateral en escritorio, fila de accesos en el celular. */
export function AdminShell({ active, children }: { active: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-ink lg:flex">
      <aside className="border-b border-border bg-surface lg:fixed lg:inset-y-0 lg:w-64 lg:border-r lg:border-b-0">
        <div className="flex items-center gap-3 px-4 pt-4 lg:px-5 lg:pt-6">
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-lg font-bold text-surface">S</span>
          <span>
            <span className="block text-lg leading-tight font-bold text-brand-strong">Sirvo</span>
            <span className="block text-[11px] font-bold tracking-wider text-ink-muted uppercase">Panel del local</span>
          </span>
        </div>
        <nav aria-label="Panel del local" className="flex gap-1 overflow-x-auto px-4 py-3 lg:mt-4 lg:flex-col lg:px-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const current = href === active;
            return (
              <Link key={href} href={href} aria-current={current ? "page" : undefined}
                className={`flex min-h-11 shrink-0 items-center gap-3 rounded-xl px-4 text-[13px] font-semibold ${current ? "bg-brand-strong text-surface" : "text-ink-muted hover:bg-bg hover:text-ink"}`}>
                <Icon aria-hidden="true" className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:ml-64">{children}</main>
    </div>
  );
}
