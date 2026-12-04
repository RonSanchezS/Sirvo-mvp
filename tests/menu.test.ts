import { describe, expect, it } from "vitest";

import { availabilityMap, fromPriceCents, lineTotalCents, selectionError } from "@/lib/menu";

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
  it("indexes availability by dish", () => {
    expect(availabilityMap([{ dish_id: "d", available: false, remaining: 0 }]).get("d")?.available).toBe(false);
  });
});
