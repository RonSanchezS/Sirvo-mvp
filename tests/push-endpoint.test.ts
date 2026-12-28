import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendNotification, state } = vi.hoisted(() => ({
  sendNotification: vi.fn(),
  state: {
    notification: null as Record<string, unknown> | null,
    subscriptions: [] as Array<Record<string, string>>,
    updates: [] as Array<Record<string, unknown>>,
    deleted: [] as string[][],
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("web-push", () => ({ sendNotification }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => table === "notifications"
          ? { maybeSingle: async () => ({ data: state.notification, error: null }) }
          : Promise.resolve({ data: state.subscriptions, error: null }),
      }),
      update: (values: Record<string, unknown>) => ({ eq: async () => { state.updates.push(values); return { error: null }; } }),
      delete: () => ({ in: async (_column: string, ids: string[]) => { state.deleted.push(ids); return { error: null }; } }),
    }),
  }),
}));

import { POST } from "@/app/api/internal/push/route";
import { describePushFailure, isGoneSubscription, secretMatches } from "@/lib/push-server";

const ID = "11111111-1111-4111-8111-111111111111";
const request = (secret: string | null, body: unknown = { id: ID }) =>
  new Request("http://localhost/api/internal/push", {
    method: "POST",
    headers: secret === null ? {} : { "x-internal-secret": secret },
    body: JSON.stringify(body),
  });
const sub = (id: string) => ({ id, endpoint: `https://push.example.test/${id}`, p256dh: "p", auth: "a" });
const pushError = (statusCode: number) => Object.assign(new Error("push"), { statusCode });

const warn = vi.spyOn(console, "warn");

beforeEach(() => {
  vi.resetAllMocks();
  warn.mockImplementation(() => {});
  vi.stubEnv("INTERNAL_WEBHOOK_SECRET", "test-secret");
  vi.stubEnv("VAPID_SUBJECT", "mailto:test@example.test");
  vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "pub");
  vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
  state.notification = { id: ID, staff_id: "s1", kind: "llamado", title: "Mesa 5 te llama", body: "b", url: "/mesero", sent_at: null, attempts: 0 };
  state.subscriptions = [sub("a"), sub("b")];
  state.updates = [];
  state.deleted = [];
});

describe("secretMatches", () => {
  it("accepts only the exact secret, including different lengths, without throwing", () => {
    expect(secretMatches("test-secret", "test-secret")).toBe(true);
    expect(secretMatches("test-secreT", "test-secret")).toBe(false);
    expect(secretMatches("x", "test-secret")).toBe(false);
    expect(secretMatches("test-secret-longer", "test-secret")).toBe(false);
    expect(secretMatches(null, "test-secret")).toBe(false);
    expect(secretMatches("", "")).toBe(false);
    expect(secretMatches("test-secret", undefined)).toBe(false);
  });
});

describe("isGoneSubscription", () => {
  it("treats only 404 and 410 as gone", () => {
    expect(isGoneSubscription(pushError(404))).toBe(true);
    expect(isGoneSubscription(pushError(410))).toBe(true);
    expect(isGoneSubscription(pushError(500))).toBe(false);
    expect(isGoneSubscription(pushError(429))).toBe(false);
    expect(isGoneSubscription(new Error("Socket timeout"))).toBe(false);
    expect(isGoneSubscription(null)).toBe(false);
  });
});

describe("describePushFailure", () => {
  it("removes urls and long tokens from the reason, and handles network errors", () => {
    const token = "x".repeat(40);
    expect(describePushFailure("https://fcm.googleapis.com/fcm/send/secret", { statusCode: 400, body: `bad https://fcm.googleapis.com/${token} ${token}` }))
      .toBe("fcm.googleapis.com 400 bad … …");
    expect(describePushFailure("https://web.push.apple.com/secret", new Error("Socket timeout"))).toBe("web.push.apple.com red Socket timeout");
  });
});

describe("POST /api/internal/push", () => {
  it("rejects a missing or wrong secret before touching the database or web-push", async () => {
    expect((await POST(request(null))).status).toBe(401);
    expect((await POST(request("nope"))).status).toBe(401);
    expect(sendNotification).not.toHaveBeenCalled();
    expect(state.updates).toEqual([]);
  });

  it("rejects a body without a uuid", async () => {
    expect((await POST(request("test-secret", { id: "1; drop" }))).status).toBe(400);
  });

  it("sends with TTL 300 and high urgency, then sets sent_at and attempts", async () => {
    sendNotification.mockResolvedValue({ statusCode: 201 });
    const response = await POST(request("test-secret"));
    expect(await response.json()).toEqual({ sent: 2, gone: 0, failed: 0, retry: false });
    expect(sendNotification).toHaveBeenCalledWith(
      { endpoint: "https://push.example.test/a", keys: { p256dh: "p", auth: "a" } },
      JSON.stringify({ id: ID, kind: "llamado", title: "Mesa 5 te llama", body: "b", url: "/mesero" }),
      expect.objectContaining({ TTL: 300, urgency: "high", vapidDetails: { subject: "mailto:test@example.test", publicKey: "pub", privateKey: "priv" } }),
    );
    expect(state.updates).toEqual([{ attempts: 1, sent_at: expect.any(String) }]);
  });

  it("QA-02: deletes 404/410 subscriptions and leaves the notice pending when nobody accepted it", async () => {
    state.subscriptions = [sub("gone404"), sub("gone410"), sub("err500")];
    sendNotification.mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      throw pushError(endpoint.endsWith("gone404") ? 404 : endpoint.endsWith("gone410") ? 410 : 500);
    });
    state.notification = { ...state.notification, attempts: 2 };
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 0, gone: 2, failed: 1, retry: true });
    expect(state.deleted).toEqual([["gone404", "gone410"]]);
    expect(state.updates).toEqual([{ attempts: 3, sent_at: null }]);
  });

  it("retries a transient failure once, only on the device that failed", async () => {
    let failures = 0;
    sendNotification.mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      if (endpoint.endsWith("/b") && failures++ === 0) throw pushError(503);
    });
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 2, gone: 0, failed: 0, retry: false });
    expect(sendNotification.mock.calls.map(([s]) => s.endpoint.at(-1))).toEqual(["a", "b", "b"]);
  });

  it("does not leave the notice pending when one device already got it (the job would repeat it)", async () => {
    sendNotification.mockImplementation(async ({ endpoint }: { endpoint: string }) => {
      if (endpoint.endsWith("/b")) throw pushError(500);
    });
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 1, gone: 0, failed: 1, retry: false });
    expect(state.updates).toEqual([{ attempts: 1, sent_at: expect.any(String) }]);
  });

  it("does not repeat a rejected request at once and logs service, status and reason without the device address", async () => {
    state.subscriptions = [sub("device-token")];
    sendNotification.mockRejectedValue(Object.assign(pushError(403), { body: '{"reason":"BadJwtToken"}' }));
    expect(await (await POST(request("test-secret"))).json()).toEqual({ sent: 0, gone: 0, failed: 1, retry: true });
    expect(sendNotification).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls.flat().join(" ")).toContain("push.example.test 403 BadJwtToken");
    expect(warn.mock.calls.flat().join(" ")).not.toContain("device-token");
  });

  it.each([["no devices", []], ["only expired devices", [sub("a")]]])(
    "never marks as sent with %s, and leaves nothing to retry", async (_name, subscriptions) => {
      state.subscriptions = subscriptions;
      sendNotification.mockRejectedValue(pushError(410));
      await POST(request("test-secret"));
      expect(state.updates).toEqual([{ attempts: 5, sent_at: null }]);
    });

  it("does nothing once sent or after 5 attempts", async () => {
    state.notification = { ...state.notification, attempts: 5 };
    expect(await (await POST(request("test-secret"))).json()).toEqual({ skipped: true });
    state.notification = { ...state.notification, attempts: 1, sent_at: "2026-12-05T00:00:00Z" };
    expect(await (await POST(request("test-secret"))).json()).toEqual({ skipped: true });
    expect(sendNotification).not.toHaveBeenCalled();
    expect(state.updates).toEqual([]);
  });

  it("returns 503 without VAPID keys and 404 for an unknown notification", async () => {
    vi.stubEnv("VAPID_PRIVATE_KEY", "");
    expect((await POST(request("test-secret"))).status).toBe(503);
    vi.stubEnv("VAPID_PRIVATE_KEY", "priv");
    state.notification = null;
    expect((await POST(request("test-secret"))).status).toBe(404);
  });
});
