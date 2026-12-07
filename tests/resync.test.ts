import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RESYNC_BASE_MS, RESYNC_MAX_MS, watchResync } from "@/lib/resync";

describe("watchResync", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("no reintenta si no hay fallo", () => {
    const refetch = vi.fn();
    watchResync(false, refetch, new EventTarget());
    vi.advanceTimersByTime(60_000);
    expect(refetch).not.toHaveBeenCalled();
  });

  it("reintenta con espera creciente hasta el tope y para al limpiar", () => {
    const refetch = vi.fn();
    const stop = watchResync(true, refetch, new EventTarget());
    vi.advanceTimersByTime(RESYNC_BASE_MS);
    expect(refetch).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(RESYNC_BASE_MS * 2);
    expect(refetch).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(RESYNC_BASE_MS * 4 + RESYNC_BASE_MS * 8 + RESYNC_MAX_MS);
    expect(refetch).toHaveBeenCalledTimes(5);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(refetch).toHaveBeenCalledTimes(5);
  });

  it("vuelve a leer al recuperar la red, aun sin fallo", () => {
    const refetch = vi.fn();
    const target = new EventTarget();
    const stop = watchResync(false, refetch, target);
    target.dispatchEvent(new Event("online"));
    expect(refetch).toHaveBeenCalledTimes(1);
    stop();
    target.dispatchEvent(new Event("online"));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
