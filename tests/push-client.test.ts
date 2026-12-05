import { describe, expect, it } from "vitest";

import { isIos, needsInstall, onboardingDone, type PushState, urlBase64ToUint8Array } from "@/lib/push";

const state = (s: Partial<PushState>): PushState =>
  ({ ios: false, standalone: false, permission: "default", subscribed: false, ...s });

describe("push en el cliente", () => {
  it("decodes a base64url VAPID key without padding", () => {
    expect([...urlBase64ToUint8Array("-_8")]).toEqual([0xfb, 0xff]);
    expect(urlBase64ToUint8Array("BGtkbcjrO12YMoDuq2sCQeHlu47uPx3SHTgFKZFYiBW8Qr0D9vgyZSZPdw6_4ZFEI9Snk1VEAj2qTYI1I1YxBXE")).toHaveLength(65);
  });

  it("detects iPhone and iPad but not Android", () => {
    expect(isIos("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(true);
    expect(isIos("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIos("Mozilla/5.0 (Linux; Android 14; Pixel 7)")).toBe(false);
  });

  it("QA-03: iOS outside the home screen must install first; Android does not", () => {
    expect(needsInstall(state({ ios: true }))).toBe(true);
    expect(needsInstall(state({ ios: true, standalone: true }))).toBe(false);
    expect(needsInstall(state({ ios: false }))).toBe(false);
  });

  it("RN-05: onboarding ends only when installed (iOS), granted and subscribed", () => {
    expect(onboardingDone(state({ permission: "granted", subscribed: true }))).toBe(true);
    expect(onboardingDone(state({ ios: true, permission: "granted", subscribed: true }))).toBe(false);
    expect(onboardingDone(state({ ios: true, standalone: true, permission: "granted", subscribed: true }))).toBe(true);
    expect(onboardingDone(state({ permission: "granted" }))).toBe(false);
    expect(onboardingDone(state({ permission: "denied", subscribed: true }))).toBe(false);
  });
});
