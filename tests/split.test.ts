import { describe, expect, it } from "vitest";

import { splitEqual, sumItems } from "@/lib/split";

describe("splitEqual", () => {
  it("QA-04: pone el resto en la última parte", () => {
    expect(splitEqual(11200, 3)).toEqual([3733, 3733, 3734]);
    expect(splitEqual(100, 1)).toEqual([100]);
  });

  it("QA-04: n <= 0 o no entero falla", () => {
    expect(() => splitEqual(100, 0)).toThrow(RangeError);
    expect(() => splitEqual(100, -2)).toThrow(RangeError);
    expect(() => splitEqual(100, 1.5)).toThrow(RangeError);
  });

  it("QA-04: en 1000 casos aleatorios las partes suman el saldo", () => {
    for (let k = 0; k < 1000; k++) {
      const balance = Math.floor(Math.random() * 10_000_000);
      const n = 1 + Math.floor(Math.random() * 20);
      const parts = splitEqual(balance, n);
      expect(parts).toHaveLength(n);
      expect(parts.reduce((a, b) => a + b, 0)).toBe(balance);
      expect(parts.every((p, i) => i === n - 1 || p === Math.floor(balance / n))).toBe(true);
    }
  });
});

describe("sumItems", () => {
  it("suma solo los ítems elegidos", () => {
    const items = [{ id: "a", unit_price_cents: 1500, qty: 1 }, { id: "b", unit_price_cents: 2000, qty: 2 }, { id: "c", unit_price_cents: 700, qty: 1 }];
    expect(sumItems(items, ["a", "b"])).toBe(5500);
    expect(sumItems(items, [])).toBe(0);
    expect(sumItems(items, ["x"])).toBe(0);
  });
});
