import { describe, expect, it } from "vitest";

import { cartTotalCents, formatCountdown, isExpired, msUntilExpiry } from "@/lib/cart";

const at = (ms: number) => new Date(ms).toISOString();

describe("cart", () => {
  it("totals the frozen price times quantity and skips sold-out items", () => {
    const items = [{ id: "a", qty: 2, unit_price_cents: 1200 }, { id: "b", qty: 1, unit_price_cents: 500 }];
    expect(cartTotalCents(items)).toBe(2900);
    expect(cartTotalCents(items, new Set(["b"]))).toBe(2400);
  });
  it("detects expired items", () => {
    expect(isExpired({ reserved_until: at(1000) }, 1000)).toBe(true);
    expect(isExpired({ reserved_until: at(1001) }, 1000)).toBe(false);
  });
  it("finds the first live expiry and ignores expired items", () => {
    expect(msUntilExpiry([{ reserved_until: at(500) }, { reserved_until: at(9000) }, { reserved_until: at(4000) }], 1000)).toBe(3000);
    expect(msUntilExpiry([{ reserved_until: at(500) }], 1000)).toBeNull();
    expect(msUntilExpiry([], 1000)).toBeNull();
  });
  it("formats the countdown as m:ss", () => {
    expect(formatCountdown(600_000)).toBe("10:00");
    expect(formatCountdown(61_001)).toBe("1:02");
    expect(formatCountdown(-5)).toBe("0:00");
  });
});
