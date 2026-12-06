import { describe, expect, it } from "vitest";

import { businessDay, isValidRange } from "../src/lib/report";

describe("businessDay", () => {
  it("keeps the previous business day before day_close_time and starts a new one at it (D15)", () => {
    expect(businessDay(new Date("2026-11-11T03:59:59-04:00"), "America/La_Paz", "04:00:00")).toBe("2026-11-10");
    expect(businessDay(new Date("2026-11-11T04:00:00-04:00"), "America/La_Paz", "04:00:00")).toBe("2026-11-11");
    expect(businessDay(new Date("2026-11-11T23:30:00-04:00"), "America/La_Paz", "04:00")).toBe("2026-11-11");
  });
});

describe("isValidRange", () => {
  it("accepts one day and up to 92 days", () => {
    expect(isValidRange("2026-11-10", "2026-11-10")).toBe(true);
    expect(isValidRange("2026-01-01", "2026-04-02")).toBe(true);
  });

  it("rejects reversed, too long or malformed ranges", () => {
    expect(isValidRange("2026-11-11", "2026-11-10")).toBe(false);
    expect(isValidRange("2026-01-01", "2026-04-03")).toBe(false);
    expect(isValidRange("", "2026-11-10")).toBe(false);
    expect(isValidRange("2026-13-40", "2026-13-41")).toBe(false);
  });
});
