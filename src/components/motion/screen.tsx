"use client";

import { cn } from "cn";
import { useDragControls, useIsPresent, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import {
  createContext, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject, useContext, useEffect, useRef,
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
  /** Escape cierra la pantalla, como su botón de volver. */
  onClose?: () => void;
  children: ReactNode;
};

/** Escape cierra solo el diálogo de más arriba: el evento no sigue a los de abajo. */
const escapeTo = (close?: () => void) => (e: KeyboardEvent<HTMLElement>) => {
  if (e.key !== "Escape" || !close) return;
  e.stopPropagation();
  close();
};

/** Pantalla apilada (carrito, estado, cuenta, detalle de mesa, agregar pedido). Usar dentro de <AnimatePresence>. */
export function Screen({ label, layer = "z-20", tone = "bg-bg", footer, onClose, children }: ScreenProps) {
  const ref = useRef<HTMLDivElement>(null);
  const present = useIsPresent();
  const reduce = useReducedMotion();
  useDialogFocus(ref, present);

  return (
    <m.div
      ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={escapeTo(onClose)}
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
        ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={escapeTo(onDismiss)}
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
