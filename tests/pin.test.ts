import { afterEach, describe, expect, it, vi } from "vitest";

import { destinationFor } from "../src/lib/auth/roles";
import { derivePassword, staffEmail, validatePin } from "../src/lib/pin";

afterEach(() => vi.unstubAllEnvs());

describe("derivePassword", () => {
  it("es determinista, de 43 caracteres base64url y depende de pepper, usuario y PIN", () => {
    vi.stubEnv("STAFF_PIN_PEPPER", "pepper-a");
    const base = derivePassword("staff-1", "4827");
    expect(derivePassword("staff-1", "4827")).toBe(base);
    expect(base).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(derivePassword("staff-2", "4827")).not.toBe(base);
    expect(derivePassword("staff-1", "4828")).not.toBe(base);

    vi.stubEnv("STAFF_PIN_PEPPER", "pepper-b");
    expect(derivePassword("staff-1", "4827")).not.toBe(base);
  });

  it("falla sin pepper", () => {
    vi.stubEnv("STAFF_PIN_PEPPER", "");
    expect(() => derivePassword("staff-1", "4827")).toThrow();
  });
});

describe("validatePin", () => {
  it.each(["4827", "593714", "1357", "2580", "1235"])("acepta %s", (pin) => {
    expect(validatePin(pin)).toEqual({ ok: true });
  });

  it.each(["1111", "000000", "1234", "123456", "4321", "987654", "0123"])("rechaza %s por débil", (pin) => {
    expect(validatePin(pin)).toEqual({ ok: false, code: "pin_weak" });
  });

  it.each(["", "123", "1234567", "12a4", "48 27"])("rechaza %j por formato", (pin) => {
    expect(validatePin(pin)).toEqual({ ok: false, code: "pin_invalid" });
  });
});

describe("staffEmail y destinos", () => {
  it("arma el correo sintético", () => {
    expect(staffEmail("abc")).toBe("staff-abc@staff.sirvo.invalid");
  });

  it("lleva cada rol a su superficie", () => {
    expect(destinationFor(["cocina"])).toBe("/kds");
    expect(destinationFor(["mesero"])).toBe("/mesero");
    expect(destinationFor(["cajero"])).toBe("/mesero");
    expect(destinationFor(["encargado"])).toBe("/mesero");
    expect(destinationFor(["dueno"])).toBe("/admin");
  });
});
