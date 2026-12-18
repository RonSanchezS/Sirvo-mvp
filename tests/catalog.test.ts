import { describe, expect, it } from "vitest";

import { availabilityLabel, parsePortions, parsePriceCents, parseQuota, validateDishImage } from "@/lib/catalog";

const form = (o: Record<string, string>) => ({ get: (k: string) => o[k] ?? null });

describe("parsePriceCents", () => {
  it.each([["25", 2500], ["25,5", 2550], ["25.50", 2550], ["0", 0], ["0,05", 5], [" 7 ", 700]])("parses %s", (i, c) =>
    expect(parsePriceCents(i)).toEqual({ ok: true, value: c }));
  it.each(["-1", "1,234", "abc", "", "1e3", "1,", ",5", "99999999999"])("rejects %s", (i) => expect(parsePriceCents(i).ok).toBe(false));
  it("rejects non-strings", () => expect(parsePriceCents(null).ok).toBe(false));
});

describe("parseQuota", () => {
  it("empty means no quota", () => expect(parseQuota("")).toEqual({ ok: true, value: null }));
  it("accepts a positive integer", () => expect(parseQuota("30")).toEqual({ ok: true, value: 30 }));
  it.each(["0", "-3", "1.5", "x", "100001"])("rejects %s", (i) => expect(parseQuota(i).ok).toBe(false));
});

describe("parsePortions", () => {
  it("keeps two portions and ignores empty rows", () =>
    expect(parsePortions(form({ portion_name_0: "Entera", portion_price_0: "25", portion_name_1: "Media", portion_price_1: "15,5" })))
      .toEqual({ ok: true, value: [{ name: "Entera", price_cents: 2500 }, { name: "Media", price_cents: 1550 }] }));
  it("defaults the name to Única", () =>
    expect(parsePortions(form({ portion_price_0: "10" }))).toEqual({ ok: true, value: [{ name: "Única", price_cents: 1000 }] }));
  it("requires at least one portion", () => expect(parsePortions(form({})).ok).toBe(false));
  it("rejects a bad price", () => expect(parsePortions(form({ portion_name_0: "A", portion_price_0: "-2" })).ok).toBe(false));
  it("rejects a name without price", () => expect(parsePortions(form({ portion_name_0: "A" })).ok).toBe(false));
  it("needs a name per portion when there are several", () => {
    const r = parsePortions(form({ portion_name_0: "Entera", portion_price_0: "25", portion_price_1: "15" }));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("nombre de la porción 2") });
  });
  it("rejects two unnamed prices instead of two Única", () =>
    expect(parsePortions(form({ portion_price_0: "25", portion_price_1: "15" })).ok).toBe(false));
  it("rejects repeated names", () =>
    expect(parsePortions(form({ portion_name_0: "Media", portion_price_0: "25", portion_name_1: "media", portion_price_1: "15" })).ok).toBe(false));
});

describe("validateDishImage and labels", () => {
  it("accepts png under 2 MB", () => expect(validateDishImage({ size: 1000, type: "image/png" })).toBeNull());
  it("rejects gif", () => expect(validateDishImage({ size: 1000, type: "image/gif" })).not.toBeNull());
  it("rejects over 2 MB", () => expect(validateDishImage({ size: 2 * 1024 * 1024 + 1, type: "image/webp" })).not.toBeNull());
  it("states availability as text", () => expect([availabilityLabel(true), availabilityLabel(false)]).toEqual(["Disponible", "Agotado"]));
});
