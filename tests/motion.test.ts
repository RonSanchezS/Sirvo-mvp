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
