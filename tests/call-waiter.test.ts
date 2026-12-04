import { describe, expect, it } from "vitest";

import { callButtonLabel } from "@/lib/call-waiter";

describe("callButtonLabel", () => {
  it("offers the call until the waiter has been notified", () => {
    expect(callButtonLabel(false)).toBe("Llamar al mesero");
    expect(callButtonLabel(true)).toBe("Mesero avisado");
  });
});
