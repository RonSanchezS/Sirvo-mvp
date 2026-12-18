"use client";

import { cn } from "cn";
import * as m from "motion/react-m";
import { type ReactNode, useEffect, useState } from "react";

import { DURATION, FLASH, SCALE, SPRING } from "@/lib/motion";

/** Cuenta los cambios de `value` (no anima al montar ni cuando el valor se repite en una relectura). */
function useChangeCount<T>(value: T, counts: (v: T) => boolean = () => true, initial = 0): number {
  const [prev, setPrev] = useState(value);
  const [count, setCount] = useState(initial);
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
/** Claves que ya destellaron al montarse en esta pestaña (Flash con `seenKey`). */
const seen = new Set<string>();

/**
 * Capa que destella 600 ms cuando `trigger` cambia a un valor no nulo. Con `seenKey` también destella al montarse
 * la primera vez que se ve esa clave (un pedido que llega o se abre por primera vez). El padre debe tener `relative`.
 * Solo opacidad: se conserva con «reducir movimiento».
 */
export function Flash({ trigger, className, seenKey }: { trigger: string | number | null; className?: string; seenKey?: string }) {
  const count = useChangeCount(trigger, (v) => v !== null, seenKey && trigger !== null && !seen.has(seenKey) ? 1 : 0);
  useEffect(() => { if (seenKey) seen.add(seenKey); }, [seenKey]);
  if (count === 0) return null;
  return (
    <m.span
      key={count} aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: [...FLASH.keyframes] }}
      transition={{ duration: DURATION.emphasis, times: [...FLASH.times], ease: "linear" }}
      className={cn("pointer-events-none absolute inset-0 rounded-[inherit] bg-brand/10", className)}
    />
  );
}
