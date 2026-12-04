import { describe, expect, it } from "vitest";

import { parseTableRange, tableLabel, tableUrl } from "@/lib/tables";

describe("parseTableRange", () => {
  it("accepts a valid range", () => expect(parseTableRange("1", "10")).toEqual({ ok: true, value: { from: 1, to: 10 } }));
  it("accepts a single table", () => expect(parseTableRange("5", "5").ok).toBe(true));
  it.each([["0", "5"], ["-1", "5"], ["1.5", "5"], ["a", "5"], ["", "5"], ["1", ""], ["5", "1"], ["1", "501"]])(
    "rejects %s-%s", (f, t) => expect(parseTableRange(f, t).ok).toBe(false));
  it("allows exactly 500 tables", () => expect(parseTableRange("1", "500").ok).toBe(true));
  it("rejects non-string input", () => expect(parseTableRange(null, 3).ok).toBe(false));
});

describe("tableUrl", () => {
  it("builds /m/<token> from the app URL", () => expect(tableUrl("https://app.sirvo.test", "abc_-123")).toBe("https://app.sirvo.test/m/abc_-123"));
  it("ignores trailing slashes", () => expect(tableUrl("https://app.sirvo.test//", "t")).toBe("https://app.sirvo.test/m/t"));
  it("labels the card", () => expect(tableLabel(7)).toBe("Mesa 7"));
});
