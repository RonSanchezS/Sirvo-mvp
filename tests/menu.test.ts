import { describe, expect, it } from "vitest";

import { ALL_CATEGORIES, availabilityMap, dishesForTab, fromPriceCents, isSoldOut, lineTotalCents, selectionError } from "@/lib/menu";

const base = { portionId: "p1", allergyNote: "", notes: "", qty: 1 };

describe("menu", () => {
  it("shows the cheapest portion as the from price", () => {
    expect(fromPriceCents([{ price_cents: 3000 }, { price_cents: 1800 }])).toBe(1800);
    expect(fromPriceCents([])).toBeNull();
  });
  it("totals portion plus extras times quantity", () => {
    expect(lineTotalCents({ price_cents: 2500 }, [{ price_cents: 300 }, { price_cents: 200 }], 3)).toBe(9000);
  });
  it("requires a portion", () => expect(selectionError({ ...base, portionId: null })).toBe("Elige una porción."));
  it("accepts 120 characters and rejects 121", () => {
    expect(selectionError({ ...base, allergyNote: "a".repeat(120), notes: "b".repeat(120) })).toBeNull();
    expect(selectionError({ ...base, allergyNote: "a".repeat(121) })).toMatch(/alergia/);
    expect(selectionError({ ...base, notes: "b".repeat(121) })).toMatch(/notas/);
  });
  it("limits the quantity", () => {
    expect(selectionError({ ...base, qty: 0 })).not.toBeNull();
    expect(selectionError({ ...base, qty: 3 }, 2)).not.toBeNull();
    expect(selectionError({ ...base, qty: 2 }, 2)).toBeNull();
  });
  it("requires the detail when Otros is checked", () => {
    expect(selectionError({ ...base, otherAllergy: true, allergyNote: "  " })).toMatch(/Otros/);
    expect(selectionError({ ...base, otherAllergy: true, allergyNote: "Kiwi" })).toBeNull();
  });
  it("shows every priced dish in category order under Ver todos", () => {
    const d = (id: string, category_id: string, n = 1) => ({ id, category_id, dish_portions: Array(n).fill({}) });
    const dishes = [d("a", "c2"), d("b", "c1"), d("x", "c1", 0)];
    expect(dishesForTab(dishes, ["c1", "c2"], ALL_CATEGORIES).map((x) => x.id)).toEqual(["b", "a"]);
    expect(dishesForTab(dishes, ["c1", "c2"], "c1").map((x) => x.id)).toEqual(["b"]);
    expect(dishesForTab(dishes, ["c1", "c2", "c3"], "c3")).toEqual([]);
  });
  it("indexes availability by dish", () => {
    expect(availabilityMap([{ dish_id: "d", available: false, remaining: 0 }]).get("d")?.available).toBe(false);
  });
  it("treats a dish hidden during the visit as sold out, but only once availability was read", () => {
    const avail = availabilityMap([{ dish_id: "d", available: true, remaining: null }, { dish_id: "x", available: false, remaining: 0 }]);
    expect(["d", "x", "hidden"].map((id) => isSoldOut(avail, id))).toEqual([false, true, true]);
    expect(isSoldOut(new Map(), "d")).toBe(false);
  });
});
