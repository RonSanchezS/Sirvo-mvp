import { describe, expect, it } from "vitest";

import {
  allergyText, canUndo, formatElapsed, groupKdsColumns, type KdsItem, pageStarts, UNDO_MS, waitingLabel,
} from "@/lib/kds";

const item = (id: string, order_id: string, state: KdsItem["state"], extra: Partial<KdsItem> = {}): KdsItem => ({
  id, order_id, table_number: 5, order_at: "2026-12-05T12:00:00Z", dish_name: id, portion_name: "Entera",
  removed_ingredients: [], extras: [], notes: null, allergens: [], allergy_note: null, state, ready_at: null,
  ready_overdue: false, ...extra,
});

describe("kds", () => {
  it("groups items into columns and one card per order, keeping order", () => {
    const cols = groupKdsColumns([
      item("a", "o1", "nuevo"), item("b", "o2", "nuevo"), item("c", "o1", "preparando"),
      item("d", "o1", "nuevo"), item("e", "o2", "listo", { ready_overdue: true }), item("f", "o2", "listo"),
    ]);
    expect(cols.nuevo.map((c) => [c.orderId, c.items.map((i) => i.id)])).toEqual([["o1", ["a", "d"]], ["o2", ["b"]]]);
    expect(cols.preparando.map((c) => c.orderId)).toEqual(["o1"]);
    expect(cols.listo).toHaveLength(1);
    expect(cols.listo[0].overdue).toBe(true);
    expect(cols.nuevo[0].overdue).toBe(false);
  });

  it("formats the counter as mm:ss and never negative", () => {
    const t0 = Date.parse("2026-12-05T12:00:00Z");
    expect(formatElapsed("2026-12-05T12:00:00Z", t0 + 65_400)).toBe("01:05");
    expect(formatElapsed("2026-12-05T12:00:00Z", t0 + 75 * 60_000 + 3_000)).toBe("75:03");
    expect(formatElapsed("2026-12-05T12:00:00Z", t0 - 5_000)).toBe("00:00");
  });

  it("labels waiting items and overdue ones with text", () => {
    const now = Date.parse("2026-12-05T12:02:09Z");
    expect(waitingLabel({ ready_at: "2026-12-05T12:00:00Z", ready_overdue: false }, now)).toBe("Esperando retiro 02:09");
    expect(waitingLabel({ ready_at: "2026-12-05T12:00:00Z", ready_overdue: true }, now)).toBe("Esperando retiro · vencido 02:09");
  });

  it("builds the allergy stripe from allergens and note", () => {
    expect(allergyText({ allergens: [], allergy_note: null })).toBeNull();
    expect(allergyText({ allergens: [], allergy_note: "  " })).toBeNull();
    expect(allergyText({ allergens: ["Gluten", "Maní"], allergy_note: null })).toBe("ALERGIA: Gluten, Maní");
    expect(allergyText({ allergens: ["Gluten"], allergy_note: "Celíaco" })).toBe("ALERGIA: Gluten · Celíaco");
    expect(allergyText({ allergens: [], allergy_note: "Sin maní" })).toBe("ALERGIA: Sin maní");
  });

  it("keeps undo available for 8 s", () => {
    expect(canUndo(null, 0)).toBe(false);
    expect(canUndo({ at: 1_000 }, 1_000 + UNDO_MS - 1)).toBe(true);
    expect(canUndo({ at: 1_000 }, 1_000 + UNDO_MS)).toBe(false);
  });
});

describe("pageStarts", () => {
  it("parte en páginas de tarjetas completas", () => {
    // tarjetas de 100 px con 12 px de separación en una columna de 300 px: entran 2 por página
    const boxes: [number, number][] = [0, 1, 2, 3, 4].map((i) => [i * 112, i * 112 + 100]);
    expect(pageStarts(boxes, 300)).toEqual([0, 2, 4]);
  });
  it("una sola página cuando todo entra o no hay tarjetas", () => {
    expect(pageStarts([[0, 100], [112, 212]], 300)).toEqual([0]);
    expect(pageStarts([], 300)).toEqual([0]);
  });
  it("una tarjeta más alta que la pantalla va sola", () => {
    expect(pageStarts([[0, 100], [112, 600], [612, 700]], 300)).toEqual([0, 1, 2]);
  });
  it("sin alto medido no pagina", () => {
    expect(pageStarts([[0, 100], [112, 212]], 0)).toEqual([0]);
  });
});
