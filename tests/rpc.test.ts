import { beforeEach, describe, expect, it, vi } from "vitest";

import { callRpc } from "../src/lib/rpc";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("../src/lib/supabase/browser", () => ({ createBrowserSupabaseClient: () => ({ rpc }) }));

beforeEach(() => rpc.mockReset());

describe("callRpc", () => {
  it("forwards the request once and returns the result", async () => {
    rpc.mockResolvedValue({ data: { id: "test" }, error: null, status: 200 });

    await expect(callRpc<{ id: string }>("example", { p_count: 1 })).resolves.toEqual({
      ok: true,
      data: { id: "test" },
    });
    expect(rpc).toHaveBeenCalledExactlyOnceWith("example", { p_count: 1 });
  });

  it("returns a translated business code without retrying a P0001 error", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "forbidden" }, status: 503 });
    await expect(callRpc("example")).resolves.toEqual({ ok: false, code: "forbidden", retryable: false });
    expect(rpc).toHaveBeenCalledTimes(1);
  });

  it.each([["42501", "forbidden"], ["PGRST303", "not_authenticated"]])("explains %s as %s", async (dbCode, code) => {
    rpc.mockResolvedValue({ data: null, error: { code: dbCode, message: "x" }, status: 401 });
    await expect(callRpc("example")).resolves.toEqual({ ok: false, code, retryable: false });
  });

  it("does not expose unknown server error details", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "private database details" }, status: 400 });
    await expect(callRpc("example")).resolves.toEqual({ ok: false, code: "unknown", retryable: false });
  });

  it.each([
    [0, "TypeError: Failed to fetch", "network", true],
    [0, "AbortError: Signal aborted", "unknown", false],
    [0, "TypeError: Converting circular structure to JSON", "unknown", false],
    [408, "Request Timeout", "unknown", false],
    [429, "Too many requests", "unknown", false],
    [503, "Service unavailable", "unknown", true],
  ])("classifies an HTTP %s result without sending another request", async (status, message, code, retryable) => {
    rpc.mockResolvedValue({ data: null, error: { code: "", message }, status });

    await expect(callRpc("example")).resolves.toEqual({ ok: false, code, retryable });
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
