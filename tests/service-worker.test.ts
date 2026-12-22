import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const SW_SOURCE = readFileSync(join(__dirname, "..", "public", "sw.js"), "utf8");

type Listener = (event: Record<string, unknown>) => void;

type FakeWindow = { focus: () => Promise<void>; navigate?: (url: string) => Promise<unknown>; postMessage?: (msg: unknown) => void };

function loadServiceWorker(windows: FakeWindow[] = []) {
  const listeners = new Map<string, Listener>();
  const showNotification = vi.fn(async (...args: unknown[]) => { void args; });
  const openWindow = vi.fn(async () => null);
  const matchAll = vi.fn(async () => windows);
  const self = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    registration: { showNotification },
    clients: { matchAll, openWindow },
  };
  runInNewContext(SW_SOURCE, { self, URL });
  const waitUntilPromises: Promise<unknown>[] = [];
  const dispatch = (type: string, event: Record<string, unknown>) => {
    const waitUntil = (promise: Promise<unknown>) => waitUntilPromises.push(promise);
    listeners.get(type)?.({ ...event, waitUntil });
    return Promise.all(waitUntilPromises);
  };
  return { dispatch, listeners, showNotification, openWindow, matchAll };
}

const pushEvent = (payload: string) => ({ data: { json: () => JSON.parse(payload), text: () => payload } });

describe("sw.js", () => {
  it("registers only push and notificationclick, with no fetch handler", () => {
    const { listeners } = loadServiceWorker();
    expect([...listeners.keys()].sort()).toEqual(["notificationclick", "push"]);
  });

  it("shows the push title, body, url and a kind+id tag", async () => {
    const { dispatch, showNotification } = loadServiceWorker();

    await dispatch(
      "push",
      pushEvent(JSON.stringify({ title: "Pedido listo", body: "Mesa 5", kind: "pedido", id: "abc", url: "/mesero/pedidos/abc" })),
    );

    expect(showNotification).toHaveBeenCalledWith("Pedido listo", {
      body: "Mesa 5",
      data: { url: "/mesero/pedidos/abc" },
      tag: "pedido:abc",
    });
  });

  it("falls back to the mesero URL for external or missing urls", async () => {
    const { dispatch, showNotification } = loadServiceWorker();

    await dispatch("push", pushEvent(JSON.stringify({ title: "Aviso", url: "https://evil.example" })));
    await dispatch("push", pushEvent("texto plano"));

    expect(showNotification.mock.calls[0][1]).toMatchObject({ data: { url: "/mesero" } });
    expect(showNotification.mock.calls[1]).toEqual([
      "Sirvo",
      { body: "texto plano", data: { url: "/mesero" }, tag: "aviso:" },
    ]);
  });

  it("rejects a backslash url that the browser would read as protocol-relative", async () => {
    const { dispatch, showNotification } = loadServiceWorker();
    await dispatch("push", pushEvent(JSON.stringify({ url: "/\\evil.example" })));
    expect(showNotification.mock.calls[0][1]).toMatchObject({ data: { url: "/mesero" } });
  });

  it("focuses an existing window on click and takes it to the notification url", async () => {
    const focus = vi.fn(async () => undefined);
    const navigate = vi.fn(async () => ({}));
    const { dispatch, openWindow } = loadServiceWorker([{ focus, navigate }]);
    const close = vi.fn();

    await dispatch("notificationclick", { notification: { close, data: { url: "/mesero?sesion=abc" } } });

    expect(close).toHaveBeenCalled();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("/mesero?sesion=abc");
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("asks an uncontrolled window to navigate by message", async () => {
    const postMessage = vi.fn();
    const navigate = vi.fn(async () => { throw new TypeError("not controlled"); });
    const { dispatch, openWindow } = loadServiceWorker([{ focus: vi.fn(async () => undefined), navigate, postMessage }]);

    await dispatch("notificationclick", { notification: { close: vi.fn(), data: { url: "/mesero?sesion=abc" } } });

    expect(postMessage).toHaveBeenCalledWith({ type: "sirvo:navigate", url: "/mesero?sesion=abc" });
    expect(openWindow).not.toHaveBeenCalled();
  });

  it("opens the url on click when no window is open", async () => {
    const { dispatch, openWindow } = loadServiceWorker([]);

    await dispatch("notificationclick", { notification: { close: vi.fn(), data: { url: "/mesero/pedidos/abc" } } });

    expect(openWindow).toHaveBeenCalledWith("/mesero/pedidos/abc");
  });
});
