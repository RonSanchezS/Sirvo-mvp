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
