import { describe, expect, it, vi } from "vitest";

import { getErrorMessage, isBusinessErrorCode } from "../src/lib/errors";
import { formatBs } from "../src/lib/money";

describe("formatBs", () => {
  it.each([
    [11200, "Bs 112,00"],
    [123456, "Bs 1.234,56"],
    [0, "Bs 0,00"],
    [-1, "-Bs 0,01"],
    [BigInt("900719925474099301"), "Bs 9.007.199.254.740.993,01"],
  ])("formats %s cents exactly", (cents, expected) => {
    expect(formatBs(cents)).toBe(expected);
  });

  it("rejects amounts that cannot preserve cents", () => {
    expect(() => formatBs(0.1)).toThrow(RangeError);
    expect(() => formatBs(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });

  it("uses Bs even when Intl supplies a different currency symbol", () => {
    const formatter = vi.spyOn(Intl.NumberFormat.prototype, "formatToParts").mockReturnValue([
      { type: "currency", value: "BOB" },
      { type: "integer", value: "112" },
    ]);
    try {
      expect(formatBs(11200)).toBe("Bs 112,00");
    } finally {
      formatter.mockRestore();
    }
  });
});

describe("RPC error messages", () => {
  it("translates known application codes", () => {
    expect(getErrorMessage("not_authenticated")).toBe("Inicia sesión para continuar.");
    expect(getErrorMessage("subscription_paused")).toBe("La suscripción del local está pausada.");
  });

  it("does not surface unknown messages or inherited object keys", () => {
    expect(isBusinessErrorCode("__proto__")).toBe(false);
    expect(getErrorMessage("unknown")).toBe("Falló el servidor. Intenta de nuevo en un momento.");
  });
});
