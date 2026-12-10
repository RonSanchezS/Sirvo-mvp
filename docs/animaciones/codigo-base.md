# Código de referencia de las piezas base

Parte de [plan-animaciones.md](../plan-animaciones.md). Este código es la **referencia exacta** para ANIM-1 y ANIM-2: se copia tal cual. Si `npm run typecheck` o `npm run lint` fallan, se corrige lo mínimo sin cambiar valores ni comportamiento y se anota en el PR (ver «VERIFICAR AL INSTALAR» en §17 del plan).

## Índice

1. [`src/lib/motion.ts`](#1-srclibmotionts) — tokens y variantes
2. [`src/components/motion/provider.tsx`](#2-srccomponentsmotionprovidertsx) — provider
3. [`src/components/motion/screen.tsx`](#3-srccomponentsmotionscreentsx) — `Screen`, `Sheet`, `SheetDragZone`, `useDialogFocus`
4. [`src/components/ui/skeleton.tsx`](#4-srccomponentsuiskeletontsx) — `Skeleton`, `SkeletonList`
5. [`src/components/motion/pop.tsx`](#5-srccomponentsmotionpoptsx) — `Pop`, `Flash`
6. [Patrón: lista animada](#6-patrón-lista-animada)
7. [Patrón: indicador de pestañas](#7-patrón-indicador-de-pestañas)
8. [Patrón: pantalla apilada en su llamador](#8-patrón-pantalla-apilada-en-su-llamador)
9. [Pruebas unitarias](#9-pruebas-unitarias)

---

## 1. `src/lib/motion.ts`

```ts
// Tokens de movimiento de Sirvo (docs/plan-animaciones.md §5). Sin React en tiempo de ejecución: se prueba en Node.
// Motion mide el tiempo en segundos.
import type { Transition, Variants } from "motion/react";

type Bezier = [number, number, number, number];

export const DURATION = {
  instant: 0.1,
  fast: 0.16,
  base: 0.22,
  screen: 0.28,
  sheet: 0.32,
  emphasis: 0.6,
} as const;

export const EASE: { standard: Bezier; decelerate: Bezier; accelerate: Bezier } = {
  standard: [0.2, 0, 0, 1],
  decelerate: [0.05, 0.7, 0.1, 1],
  accelerate: [0.3, 0, 0.8, 0.15],
};

export const SPRING = {
  layout: { type: "spring", stiffness: 500, damping: 40, mass: 1 },
  pop: { type: "spring", stiffness: 600, damping: 25, mass: 1 },
  sheet: { type: "spring", stiffness: 400, damping: 40, mass: 1 },
} as const;

/** Píxeles. */
export const DISTANCE = { list: 8, bar: 16, exit: 24, screen: 32 } as const;
export const SCALE = { pop: 1.15, enter: 0.96 } as const;
export const STAGGER = { step: 0.03, max: 8 } as const;
/** La hoja se cierra si se arrastra más de 120 px o se suelta a más de 600 px/s hacia abajo. */
export const SHEET_DISMISS = { offset: 120, velocity: 600 } as const;
export const FLASH = { keyframes: [0, 1, 0], times: [0, 0.15, 1] } as const;

/** Entrada solo con CSS (tw-animate-css) para contenido que puede venir del servidor. No usar en ancestros de un `fixed`. */
export const FADE_IN = "animate-in fade-in-0 duration-160 ease-[cubic-bezier(0.2,0,0,1)]";

/** Retraso del elemento `i` de una lista: 30 ms por elemento, fijo desde el octavo. */
export function staggerDelay(i: number): number {
  return Math.min(Math.max(i, 0), STAGGER.max - 1) * STAGGER.step;
}

export function shouldDismissSheet(offsetY: number, velocityY: number): boolean {
  return offsetY > SHEET_DISMISS.offset || velocityY > SHEET_DISMISS.velocity;
}

const tween = (duration: number, ease: Bezier): Transition => ({ duration, ease });

/** También es la variante de «reducir movimiento» de Screen y Sheet: solo opacidad. */
export const FADE: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: tween(DURATION.fast, EASE.standard) },
  exit: { opacity: 0, transition: tween(DURATION.fast, EASE.standard) },
};

export const SCREEN: Variants = {
  initial: { opacity: 0, x: DISTANCE.screen },
  animate: {
    opacity: 1, x: 0,
    transition: { x: tween(DURATION.screen, EASE.decelerate), opacity: tween(DURATION.fast, EASE.standard) },
  },
  exit: { opacity: 0, x: DISTANCE.screen, transition: tween(DURATION.base, EASE.accelerate) },
};

export const SHEET: Variants = {
  initial: { opacity: 0, y: "100%" },
  animate: {
    opacity: 1, y: 0,
    transition: { y: tween(DURATION.sheet, EASE.decelerate), opacity: tween(DURATION.instant, EASE.standard) },
  },
  exit: { opacity: 0, y: "100%", transition: tween(DURATION.base, EASE.accelerate) },
};

/** Usar con `custom={índice}` para el escalonado; sin `custom` entra sin retraso. */
export const LIST_ITEM: Variants = {
  initial: { opacity: 0, y: DISTANCE.list },
  animate: (i: number = 0) => ({
    opacity: 1, y: 0, transition: { ...tween(DURATION.base, EASE.decelerate), delay: staggerDelay(i) },
  }),
  exit: { opacity: 0, x: DISTANCE.exit, transition: tween(DURATION.fast, EASE.accelerate) },
};

export const BAR: Variants = {
  initial: { opacity: 0, y: DISTANCE.bar },
  animate: { opacity: 1, y: 0, transition: tween(DURATION.base, EASE.decelerate) },
  exit: { opacity: 0, y: DISTANCE.bar, transition: tween(DURATION.fast, EASE.accelerate) },
};

export const CONFIRM: Variants = {
  initial: { opacity: 0, scale: SCALE.enter },
  animate: { opacity: 1, scale: 1, transition: tween(DURATION.base, EASE.decelerate) },
};

export const KDS_CARD: Variants = {
  initial: { opacity: 0, x: -DISTANCE.exit },
  animate: { opacity: 1, x: 0, transition: tween(DURATION.base, EASE.decelerate) },
  exit: { opacity: 0, x: DISTANCE.exit, transition: tween(DURATION.fast, EASE.accelerate) },
};
```

## 2. `src/components/motion/provider.tsx`

```tsx
"use client";

import { domMax, LazyMotion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * Movimiento del comensal, el mesero y el KDS (docs/plan-animaciones.md §3).
 * domMax: salidas, layout y arrastre. strict: prohíbe `motion.*` (usar `m.*`). reducedMotion: respeta el sistema.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
```

## 3. `src/components/motion/screen.tsx`

```tsx
"use client";

import { cn } from "cn";
import { useDragControls, useIsPresent, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import {
  createContext, type PointerEvent, type ReactNode, type RefObject, useContext, useEffect, useRef,
} from "react";

import { FADE, SCREEN, SHEET, shouldDismissSheet, SPRING } from "@/lib/motion";

/** Solo si el foco sigue en el diálogo (o se perdió al body): no se lo quita a otro diálogo abierto durante la salida. */
function restoreFocus(el: Element | null, dialog: HTMLElement | null) {
  const active = document.activeElement;
  const owned = !active || active === document.body || !!dialog?.contains(active);
  if (owned && el instanceof HTMLElement && el.isConnected) el.focus({ preventScroll: true });
}

/** Foco al diálogo al abrir; vuelve al elemento que lo abrió al empezar la salida o al desmontar. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, present: boolean) {
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    opener.current = document.activeElement;
    dialog?.focus({ preventScroll: true });
    return () => restoreFocus(opener.current, dialog);
  }, [ref]);
  useEffect(() => {
    if (!present) restoreFocus(opener.current, ref.current);
  }, [present, ref]);
}

export type ScreenProps = {
  /** Mismo texto que el aria-label actual de la pantalla. */
  label: string;
  /** z-20 por defecto; z-30 solo para «Tu cuenta». */
  layer?: "z-20" | "z-30";
  /** Fondo del panel: crema (bg-bg) o blanco (bg-surface). */
  tone?: "bg-bg" | "bg-surface";
  /** Barra inferior. Se pinta como hija flex (nunca `fixed`) para que el transform no la desplace. */
  footer?: ReactNode;
  children: ReactNode;
};

/** Pantalla apilada (carrito, estado, cuenta, detalle de mesa, agregar pedido). Usar dentro de <AnimatePresence>. */
export function Screen({ label, layer = "z-20", tone = "bg-bg", footer, children }: ScreenProps) {
  const ref = useRef<HTMLDivElement>(null);
  const present = useIsPresent();
  const reduce = useReducedMotion();
  useDialogFocus(ref, present);

  return (
    <m.div
      ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      inert={!present} aria-hidden={present ? undefined : true}
      variants={reduce ? FADE : SCREEN} initial="initial" animate="animate" exit="exit"
      className={cn("fixed inset-0 flex flex-col outline-none", layer, tone, !present && "pointer-events-none")}
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer && <div className="shrink-0">{footer}</div>}
    </m.div>
  );
}

const SheetDragContext = createContext<((event: PointerEvent) => void) | null>(null);

/** Zona desde la que se arrastra la hoja (la fila del asa). Fuera de un Sheet no hace nada. */
export function SheetDragZone({ className, children }: { className?: string; children: ReactNode }) {
  const start = useContext(SheetDragContext);
  return (
    <div onPointerDown={start ?? undefined} className={cn("touch-none", className)}>
      {children}
    </div>
  );
}

export type SheetProps = {
  label: string;
  /** Se llama al soltar el arrastre por encima del umbral (SHEET_DISMISS). */
  onDismiss: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

/** Hoja del plato: sube desde abajo y se cierra arrastrando la SheetDragZone hacia abajo. Usar dentro de <AnimatePresence>. */
export function Sheet({ label, onDismiss, footer, children }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null);
  const present = useIsPresent();
  const reduce = useReducedMotion();
  const controls = useDragControls();
  useDialogFocus(ref, present);

  return (
    <SheetDragContext.Provider value={(event) => controls.start(event)}>
      <m.div
        ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        inert={!present} aria-hidden={present ? undefined : true}
        variants={reduce ? FADE : SHEET} initial="initial" animate="animate" exit="exit"
        drag={present ? "y" : false} dragListener={false} dragControls={controls}
        dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 1 }}
        dragTransition={{ bounceStiffness: SPRING.sheet.stiffness, bounceDamping: SPRING.sheet.damping }}
        onDragEnd={(_, info) => { if (shouldDismissSheet(info.offset.y, info.velocity.y)) onDismiss(); }}
        className={cn("fixed inset-0 z-20 flex flex-col bg-surface outline-none", !present && "pointer-events-none")}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0">{footer}</div>}
      </m.div>
    </SheetDragContext.Provider>
  );
}
```

Notas para quien implementa:

- `inert` es una prop booleana en React 19. `aria-hidden` se quita (`undefined`) mientras está presente.
- `restoreFocus` solo devuelve el foco si el diálogo todavía lo tiene (o quedó en `body`). Sin esa guarda, el desmontaje al terminar la salida volvía a enfocar el botón de origen y le quitaba el foco a una pantalla u hoja abierta durante esa salida (§9.5 del plan). Corregido en ANIM-2.
- `dragListener={false}` además evita que Motion ponga `touch-action: pan-x` en toda la hoja (rompería su scroll vertical); el `touch-none` va solo en `SheetDragZone`.
- `useReducedMotion()` puede devolver `null` antes de leer la preferencia: se trata como «sin preferencia».
- No agregar `max-w-md` ni padding aquí: cada pantalla conserva sus contenedores internos actuales.

## 4. `src/components/ui/skeleton.tsx`

Sin `"use client"` y sin Motion: se puede usar como `fallback` de `<Suspense>` en un Server Component.

```tsx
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
```

`key={i}` es correcto aquí: los esqueletos no tienen identidad ni se animan.

## 5. `src/components/motion/pop.tsx`

```tsx
"use client";

import { cn } from "cn";
import * as m from "motion/react-m";
import { type ReactNode, useState } from "react";

import { DURATION, FLASH, SCALE, SPRING } from "@/lib/motion";

/** Cuenta los cambios de `value` (no anima al montar ni cuando el valor se repite en una relectura). */
function useChangeCount<T>(value: T, counts: (v: T) => boolean = () => true): number {
  const [prev, setPrev] = useState(value);
  const [count, setCount] = useState(0);
  if (value !== prev) {
    setPrev(value);
    if (counts(value)) setCount(count + 1);
  }
  return count;
}

/** Rebote de escala cuando cambia `value` (contador, total, icono de estado). */
export function Pop({ value, children, className }: { value: string | number; children: ReactNode; className?: string }) {
  const count = useChangeCount(value);
  return (
    <m.span
      key={count} initial={count === 0 ? false : { scale: SCALE.pop }} animate={{ scale: 1 }} transition={SPRING.pop}
      className={cn("inline-block", className)}
    >
      {children}
    </m.span>
  );
}

/**
 * Capa que destella 600 ms cuando `trigger` cambia a un valor no nulo. El padre debe tener `relative`.
 * Solo opacidad: se conserva con «reducir movimiento».
 */
export function Flash({ trigger, className }: { trigger: string | number | null; className?: string }) {
  const count = useChangeCount(trigger, (v) => v !== null);
  if (count === 0) return null;
  return (
    <m.span
      key={count} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [...FLASH.keyframes] }}
      transition={{ duration: DURATION.emphasis, times: [...FLASH.times], ease: "linear" }}
      className={cn("pointer-events-none absolute inset-0 rounded-[inherit] bg-brand/10", className)}
    />
  );
}
```

Alternativa solo si `npm run lint` rechaza el `setState` durante el render (V9):

```tsx
function useChangeCount<T>(value: T, counts: (v: T) => boolean = () => true): number {
  const prev = useRef(value);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    if (counts(value)) setCount((c) => c + 1);
  }, [value, counts]);
  return count;
}
```

(con `useRef` y `useEffect` importados de `react`; en ese caso los llamadores no pasan una función `counts` nueva en cada render: `Flash` la define fuera del componente como `const notNull = (v: unknown) => v !== null;`).

## 6. Patrón: lista animada

Para listas cuyos elementos entran y salen en vivo (carrito, llamados, listos, pedidos de la mesa). Requisitos: `key` = `id` de la fila; `AnimatePresence initial={false}` para no animar lo que ya estaba al abrir; `layout="position"` para que los hermanos se reacomoden.

```tsx
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";

import { LIST_ITEM, SPRING } from "@/lib/motion";

<ul className="flex flex-col gap-2">
  <AnimatePresence initial={false}>
    {items.map((i) => (
      <m.li
        key={i.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate" exit="exit"
        transition={{ layout: SPRING.layout }}
        className="…mismas clases que hoy…"
      >
        {/* mismo contenido que hoy */}
      </m.li>
    ))}
  </AnimatePresence>
</ul>
```

Lista con escalonado de entrada (solo el menú del comensal, C3/C15): sin `AnimatePresence`, `key` de la lista = categoría, `custom={índice}`.

```tsx
<ul key={tab} role="tabpanel" …>
  {dishes.map((d, i) => (
    <m.li key={d.id} custom={i} variants={LIST_ITEM} initial="initial" animate="animate" …>
```

## 7. Patrón: indicador de pestañas

Para `floor.tsx:137-145` (M2). El fondo rojo de la pestaña activa pasa del botón a un `m.span` con `layoutId`; el texto queda por encima.

```tsx
import * as m from "motion/react-m";

import { SPRING } from "@/lib/motion";

{TABS.map(([id, label]) => (
  <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`}
    onClick={() => setTab(id)}
    className={`relative min-h-12 min-w-0 rounded-md px-2 text-base font-semibold transition-colors duration-200 motion-reduce:transition-none ${tab === id ? "text-white" : "text-ink-muted"}`}>
    {tab === id && (
      <m.span layoutId="floor-tab-indicator" transition={SPRING.layout} aria-hidden="true"
        className="absolute inset-0 rounded-md bg-brand-strong" />
    )}
    <span className="relative">{/* mismo contenido de etiqueta que hoy (ver ANIM-8 y ANIM-9) */}</span>
  </button>
))}
```

En reposo se ve igual que hoy: el `m.span` ocupa el botón entero con el mismo `rounded-md bg-brand-strong`.

## 8. Patrón: pantalla apilada en su llamador

```tsx
import { AnimatePresence } from "motion/react";

// Antes:  {showCart && <Cart … />}
// Después:
<AnimatePresence>
  {showCart && <Cart key="cart" … />}
</AnimatePresence>
```

Y dentro del componente, el `div role="dialog" … fixed inset-0 …` se reemplaza por `Screen`:

```tsx
// Antes:
<div role="dialog" aria-modal="true" aria-label="Carrito" className="fixed inset-0 z-20 overflow-y-auto bg-bg">
  <ScreenHeader … />
  <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4 pb-32">…</div>
  <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
    <div className="mx-auto max-w-md">…botón…</div>
  </div>
</div>

// Después:
<Screen label="Carrito" footer={
  <div className="border-t border-border bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
    <div className="mx-auto max-w-md">…botón…</div>
  </div>
}>
  <ScreenHeader … />
  <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4 pb-6">…</div>
</Screen>
```

`pb-32` existía para que el contenido no quedara debajo de la barra `fixed`; con la barra como hija flex se cambia a `pb-6`.

## 9. Pruebas unitarias

### `tests/motion.test.ts` (ANIM-1)

```ts
import { describe, expect, it } from "vitest";

import {
  BAR, DURATION, EASE, FADE, KDS_CARD, LIST_ITEM, SCREEN, SHEET, shouldDismissSheet, SPRING, staggerDelay,
} from "../src/lib/motion";

describe("tokens de movimiento", () => {
  it("ninguna duración de interfaz pasa de 320 ms y el resalte dura 600 ms", () => {
    const { emphasis, ...ui } = DURATION;
    for (const d of Object.values(ui)) expect(d).toBeLessThanOrEqual(0.32);
    expect(emphasis).toBe(0.6);
  });

  it("las curvas son cubic-bezier con x entre 0 y 1", () => {
    for (const [x1, , x2] of Object.values(EASE)) {
      for (const x of [x1, x2]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
      }
    }
  });

  it("los resortes no rebotan de más (amortiguamiento ≥ 0,5)", () => {
    for (const s of Object.values(SPRING)) {
      expect(s.damping / (2 * Math.sqrt(s.stiffness * s.mass))).toBeGreaterThanOrEqual(0.5);
    }
  });

  it("el escalonado avanza 30 ms y se detiene en el octavo elemento", () => {
    expect(staggerDelay(-1)).toBe(0);
    expect(staggerDelay(0)).toBe(0);
    expect(staggerDelay(1)).toBeCloseTo(0.03);
    expect(staggerDelay(7)).toBeCloseTo(0.21);
    expect(staggerDelay(50)).toBeCloseTo(0.21);
  });

  it("la hoja se cierra por distancia o por velocidad, no en el umbral exacto", () => {
    expect(shouldDismissSheet(121, 0)).toBe(true);
    expect(shouldDismissSheet(120, 0)).toBe(false);
    expect(shouldDismissSheet(10, 601)).toBe(true);
    expect(shouldDismissSheet(10, 600)).toBe(false);
    expect(shouldDismissSheet(-200, -900)).toBe(false);
  });

  it("FADE (variante de reducir movimiento) solo toca la opacidad", () => {
    expect(Object.keys(FADE.initial as object)).toEqual(["opacity"]);
    expect(Object.keys(FADE.animate as object).filter((k) => k !== "transition")).toEqual(["opacity"]);
    expect(Object.keys(FADE.exit as object).filter((k) => k !== "transition")).toEqual(["opacity"]);
  });

  it("las salidas vuelven por el mismo lado por el que se entra", () => {
    expect(SCREEN.exit).toMatchObject({ x: 32, opacity: 0 });
    expect(SHEET.exit).toMatchObject({ y: "100%", opacity: 0 });
    expect(BAR.exit).toMatchObject({ y: 16, opacity: 0 });
    expect(LIST_ITEM.exit).toMatchObject({ x: 24, opacity: 0 });
    expect(KDS_CARD.initial).toMatchObject({ x: -24 });
    expect(KDS_CARD.exit).toMatchObject({ x: 24 });
  });
});
```

### `tests/motion-components.test.tsx` (ANIM-2)

```tsx
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Flash, Pop } from "../src/components/motion/pop";
import { Skeleton, SkeletonList } from "../src/components/ui/skeleton";

describe("Skeleton", () => {
  it("es decorativo y no pulsa con reducir movimiento", () => {
    const html = renderToStaticMarkup(<Skeleton className="h-4" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("animate-pulse");
    expect(html).toContain("motion-reduce:animate-none");
  });

  it("SkeletonList anuncia el texto de carga", () => {
    const html = renderToStaticMarkup(<SkeletonList label="Cargando el pedido…" rows={2} itemClassName="h-10" />);
    expect(html).toContain('role="status"');
    expect(html).toContain("Cargando el pedido…");
    expect(html.match(/data-slot="skeleton"/g)).toHaveLength(2);
  });
});

describe("Pop y Flash", () => {
  it("Pop muestra el contenido sin estilo inicial al montar", () => {
    const html = renderToStaticMarkup(<Pop value={2}>2</Pop>);
    expect(html).toContain(">2<");
    expect(html).not.toContain("scale");
  });

  it("Flash no pinta nada al montar", () => {
    expect(renderToStaticMarkup(<Flash trigger="listo" />)).toBe("");
  });
});
```
