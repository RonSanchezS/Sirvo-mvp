"use client";

import { Search } from "lucide-react";
import { useState, type ReactNode } from "react";

import { card, inp, kicker } from "../styles";

type Item = { id: string; name: string; available: boolean; row: ReactNode };

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Tabla de platos con búsqueda y filtro de estado (Stitch 547aaab0…). Oculta filas sin desmontarlas: conserva lo que se está editando. */
export function DishList({ items, cells }: { items: Item[]; cells: string }) {
  const [query, setQuery] = useState("");
  const [state, setState] = useState("all");
  const match = (d: Item) => fold(d.name).includes(fold(query.trim())) && (state === "all" || (state === "available") === d.available);
  return <section aria-label="Platos" className={`${card} @container min-w-0 overflow-hidden`}>
    <div className="grid gap-2 bg-bg/60 p-4 @xl:flex">
      <label className="relative flex-1">
        <Search aria-hidden className="absolute top-3.5 left-3 size-5 text-ink-muted" />
        <span className="sr-only">Buscar plato</span>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Busca un plato por su nombre" className={`${inp} w-full pl-10`} />
      </label>
      <select aria-label="Filtrar por estado" value={state} onChange={(e) => setState(e.target.value)} className={`${inp} text-[13px] font-semibold`}>
        <option value="all">Todos los estados</option><option value="available">Disponibles</option><option value="out">Agotados</option>
      </select>
    </div>
    <div aria-hidden className={`hidden items-center gap-3 border-b border-border bg-bg/60 px-4 pb-3 @xl:flex ${kicker}`}>
      <span className="w-12" /><span className={cells}><span>Plato</span><span>Precio</span><span>Estado</span></span><span className="w-12 text-right">Editar</span>
    </div>
    <ul>{items.map((d) => <li key={d.id} hidden={!match(d)} className="border-t border-border first:border-t-0" data-testid={`plato-${d.name}`}>{d.row}</li>)}</ul>
    {!items.some(match) && <p role="status" className="p-4 text-sm text-ink-muted">Ningún plato coincide con tu búsqueda.</p>}
  </section>;
}
