import { describe, expect, it } from "vitest";

import { parseLocalSettings, parseLocation, validateQrFile } from "@/lib/local-settings";

const form = (o: Record<string, string>) => new Map(Object.entries({
  order_mode: "directo", assignment_mode: "zonas", day_close_hour: "4", ready_timeout_min: "5", shift_max_hours: "", ...o,
}));

describe("parseLocalSettings", () => {
  it("acepta valores válidos y normaliza la hora", () =>
    expect(parseLocalSettings(form({}))).toEqual({ ok: true, value: {
      order_mode: "directo", assignment_mode: "zonas", day_close_time: "04:00", ready_timeout_min: 5, shift_max_hours: null } }));
  it.each(["1", "60"])("acepta timeout %s", (t) => expect(parseLocalSettings(form({ ready_timeout_min: t })).ok).toBe(true));
  it.each(["0", "61", "-1", "5.5", "", "abc"])("rechaza timeout %s", (t) =>
    expect(parseLocalSettings(form({ ready_timeout_min: t })).ok).toBe(false));
  it.each(["24", "-1", "x", ""])("rechaza hora %s", (h) => expect(parseLocalSettings(form({ day_close_hour: h })).ok).toBe(false));
  it.each([["1", true], ["24", true], ["0", false], ["25", false], ["8.5", false], ["abc", false]])("duración del turno %s → %s", (h, ok) =>
    expect(parseLocalSettings(form({ shift_max_hours: h })).ok).toBe(ok));
  it("rechaza modos fuera del modelo", () => {
    expect(parseLocalSettings(form({ order_mode: "otro" })).ok).toBe(false);
    expect(parseLocalSettings(form({ assignment_mode: "otro" })).ok).toBe(false);
  });
});

describe("validateQrFile", () => {
  it("acepta PNG pequeño", () => expect(validateQrFile({ size: 1000, type: "image/png" })).toBeNull());
  it("rechaza tipo no permitido", () => expect(validateQrFile({ size: 10, type: "application/pdf" })).not.toBeNull());
  it("rechaza archivo grande", () => expect(validateQrFile({ size: 3 * 1024 * 1024, type: "image/png" })).not.toBeNull());
});

describe("parseLocation", () => {
  it("lee las coordenadas como las copia Google Maps y vacío la quita", () => {
    expect(parseLocation("-17.78330, -63.18210")).toEqual({ ok: true, value: { latitude: -17.7833, longitude: -63.1821 } });
    expect(parseLocation("(-17.7833,-63.1821)").ok).toBe(true);
    expect(parseLocation(" ")).toEqual({ ok: true, value: { latitude: null, longitude: null } });
  });
  it.each(["Av. Banzer 123", "-17.78", "95, 10", "10, 190", "-17,78, -63,18"])("rechaza %s", (v) => expect(parseLocation(v).ok).toBe(false));
});
