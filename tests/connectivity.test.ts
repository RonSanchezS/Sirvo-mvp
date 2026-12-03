import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { isFailingChannelStatus, watchBrowserOnline, watchChannelFailure } from "../src/lib/connectivity";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("watchChannelFailure", () => {
  it("reports down only after 3 s of failure", () => {
    const onDown = vi.fn();
    watchChannelFailure(true, onDown);

    vi.advanceTimersByTime(2_999);
    expect(onDown).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onDown).toHaveBeenCalledTimes(1);
    expect(onDown).toHaveBeenLastCalledWith(true);
  });

  it("does nothing when the channel recovers before 3 s", () => {
    const onDown = vi.fn();
    const stop = watchChannelFailure(true, onDown);

    vi.advanceTimersByTime(1_000);
    stop();
    vi.advanceTimersByTime(5_000);

    expect(onDown).not.toHaveBeenCalled();
  });

  it("reports recovery after the banner was shown", () => {
    const onDown = vi.fn();
    const stop = watchChannelFailure(true, onDown);
    vi.advanceTimersByTime(3_000);

    stop();

    expect(onDown.mock.calls).toEqual([[true], [false]]);
  });

  it("never reports when the channel is healthy", () => {
    const onDown = vi.fn();
    const stop = watchChannelFailure(false, onDown);
    vi.advanceTimersByTime(10_000);
    stop();

    expect(onDown).not.toHaveBeenCalled();
  });
});

describe("isFailingChannelStatus", () => {
  it.each(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"])("treats %s as failing", (status) => {
    expect(isFailingChannelStatus(status)).toBe(true);
  });

  it.each(["SUBSCRIBED", "JOINING", undefined])("treats %s as not failing", (status) => {
    expect(isFailingChannelStatus(status)).toBe(false);
  });
});

describe("watchBrowserOnline", () => {
  it("reports offline and recovery at once, and reads the initial state", () => {
    const target = new EventTarget();
    const onOffline = vi.fn();
    const stop = watchBrowserOnline(onOffline, target, () => true);

    expect(onOffline).toHaveBeenLastCalledWith(false);

    target.dispatchEvent(new Event("offline"));
    expect(onOffline).toHaveBeenLastCalledWith(true);

    target.dispatchEvent(new Event("online"));
    expect(onOffline).toHaveBeenLastCalledWith(false);

    stop();
    target.dispatchEvent(new Event("offline"));
    expect(onOffline).toHaveBeenCalledTimes(3);
  });

  it("starts offline when the browser reports no connection", () => {
    const onOffline = vi.fn();
    watchBrowserOnline(onOffline, new EventTarget(), () => false);

    expect(onOffline).toHaveBeenCalledWith(true);
  });
});
