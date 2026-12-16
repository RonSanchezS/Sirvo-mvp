"use client";

import { Armchair, BarChart3, LayoutDashboard, Settings, ToggleRight, Users, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

const NAV = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard },
  { href: "/admin/mesas", label: "Mesas", icon: Armchair },
  { href: "/admin/catalogo", label: "Catálogo", icon: UtensilsCrossed },
  { href: "/admin/disponibilidad", label: "Disponibilidad", icon: ToggleRight },
  { href: "/admin/personal", label: "Personal", icon: Users },
  { href: "/admin/reporte", label: "Reporte", icon: BarChart3 },
  { href: "/admin/ajustes", label: "Ajustes", icon: Settings },
];

export function AdminNav({ active }: { active: string }) {
  const nav = useRef<HTMLElement>(null);
  // En el celular la fila se desplaza: deja a la vista la sección actual.
  useEffect(() => {
    const row = nav.current, item = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && item) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2;
  }, [active]);
  return (
    <nav ref={nav} aria-label="Panel del local" className="relative flex gap-1 overflow-x-auto px-4 py-3 lg:mt-3 lg:flex-col lg:px-4">
      {NAV.map(({ href, label, icon: Icon }) => {
        const current = href === active;
        return (
          <Link key={href} href={href} aria-current={current ? "page" : undefined}
            className={`flex min-h-12 shrink-0 items-center gap-2 rounded-lg px-4 text-[13px] font-semibold lg:min-h-11 lg:gap-4 ${current ? "bg-brand-strong text-surface" : "text-ink-muted hover:bg-bg hover:text-ink"}`}>
            <Icon aria-hidden="true" className="size-5" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
