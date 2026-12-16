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
