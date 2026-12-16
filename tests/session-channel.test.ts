import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";

import { watchSession } from "@/lib/session-channel";

const TOPIC = "realtime:session:s1";
let sockets: FakeSocket[] = [];

/** Servidor Realtime mínimo: responde ok a cada push. El cliente es el real. */
class FakeSocket {
  readyState = 0;
  sent: { topic: string; event: string }[] = [];
  onopen?: () => void;
  onclose?: (e: object) => void;
  onmessage?: (e: { data: string }) => void;
  constructor() {
    sockets.push(this);
    setTimeout(() => { this.readyState = 1; this.onopen?.(); });
  }
  send(raw: string) {
    const [joinRef, ref, topic, event] = JSON.parse(raw);
    this.sent.push({ topic, event });
    setTimeout(() => this.receive([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }]));
  }
  receive(message: unknown[]) { this.onmessage?.({ data: JSON.stringify(message) }); }
  change() { this.receive([null, null, TOPIC, "broadcast", { type: "broadcast", event: "change", payload: {} }]); }
  close() { this.readyState = 3; this.onclose?.({ code: 1000 }); }
  drop() { this.readyState = 3; this.onclose?.({ code: 1006 }); }
  count(event: string) { return this.sent.filter((m) => m.topic === TOPIC && m.event === event).length; }
}

function setup() {
  const client = createClient("http://localhost", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: FakeSocket as never, reconnectAfterMs: () => 10 },
  });
  return { client, onChange: vi.fn(), onSubscribed: vi.fn() };
}

describe("watchSession", () => {
  afterEach(() => { sockets = []; });

  it("avisa los cambios, vuelve a avisar al reconectar y sale del canal al limpiar", async () => {
    const { client, onChange, onSubscribed } = setup();
    const stop = watchSession(client, "s1", onChange, onSubscribed);
    await vi.waitFor(() => expect(onSubscribed).toHaveBeenCalledTimes(1));
    sockets[0].change();
    expect(onChange).toHaveBeenCalledTimes(1);

    sockets[0].drop();
    await vi.waitFor(() => expect(onSubscribed).toHaveBeenCalledTimes(2));
    sockets[1].change();
    expect(onChange).toHaveBeenCalledTimes(2);

    stop();
    await vi.waitFor(() => expect(client.getChannels()).toHaveLength(0));
    expect(sockets[1].count("phx_leave")).toBe(1);
  });

  it("si se desmonta antes de autenticar y vuelve a montar, queda una sola suscripción", async () => {
    const { client, onChange, onSubscribed } = setup();
    watchSession(client, "s1", onChange, onSubscribed)();
    const stop = watchSession(client, "s1", onChange, onSubscribed);
    await vi.waitFor(() => expect(onSubscribed).toHaveBeenCalled());
    expect(sockets.reduce((n, s) => n + s.count("phx_join"), 0)).toBe(1);
    sockets.at(-1)!.change();
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
  });
});
