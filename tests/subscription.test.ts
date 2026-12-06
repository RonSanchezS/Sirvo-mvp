import { describe, expect, it } from "vitest";

import { subscriptionNotice } from "../src/lib/subscription";

const tz = "America/La_Paz";

describe("subscriptionNotice", () => {
  it("shows expiry and the exact pause date and time in the local timezone during grace", () => {
    expect(subscriptionNotice({
      status: "grace", expired_at: "2026-11-01T14:00:00+00:00", grace_ends_at: "2026-11-09T08:00:00+00:00", timezone: tz,
    })).toEqual({
      blocked: false,
      text: "Tu suscripción venció el 01/11/2026. Se pausará el 09/11/2026 a las 04:00. Registra el pago con Sirvo para seguir operando.",
    });
  });

  it("marks paused and canceled as read-only", () => {
    const paused = subscriptionNotice({ status: "paused", expired_at: null, grace_ends_at: null, timezone: tz });
    expect(paused?.blocked).toBe(true);
    expect(paused?.text).toMatch(/^Tu suscripción está pausada\. El panel está en solo lectura/);
    expect(subscriptionNotice({ status: "canceled", expired_at: null, grace_ends_at: null, timezone: tz })?.text).toMatch(/cancelada/);
  });

  it("shows nothing while trial or active, or without data", () => {
    for (const status of ["trial", "active"] as const) {
      expect(subscriptionNotice({ status, expired_at: null, grace_ends_at: null, timezone: tz })).toBeNull();
    }
    expect(subscriptionNotice(null)).toBeNull();
  });
});
