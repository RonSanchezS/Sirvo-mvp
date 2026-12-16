import { describe, expect, it } from "vitest";

import {
  groupByOrder, groupLines, itemStatusLabel, liveTotalCents, orderProgress, type ProgressItem, type StatusItem, type StatusOrder,
} from "@/lib/table-status";

const item = (id: string, order_id: string): StatusItem =>
  ({ id, order_id, dish_name: id, portion_name: "p", state: "nuevo", void_reason: null, created_at: "" });

describe("table-status", () => {
  it("maps every state to its text", () => {
    const l = (state: StatusItem["state"], void_reason: string | null = null) => itemStatusLabel({ state, void_reason });
    expect([l("nuevo"), l("preparando"), l("listo"), l("entregado")]).toEqual(["Recibido", "Preparando", "Listo", "Entregado"]);
    expect(l("rechazado")).toBe("No disponible por alérgeno");
    expect(l("anulado", "Error de cocina")).toBe("Anulado: Error de cocina");
    expect(l("anulado")).toBe("Anulado");
  });

  it("groups items by order and skips empty orders", () => {
    const orders: StatusOrder[] = ["o1", "o2", "o3"].map((id) => ({ id, status: "sent", created_at: "" }));
    const g = groupByOrder(orders, [item("a", "o1"), item("b", "o2"), item("c", "o1")]);
    expect(g.map((x) => [x.order.id, x.items.map((i) => i.id)])).toEqual([["o1", ["a", "c"]], ["o2", ["b"]]]);
  });

  const order: StatusOrder = { id: "o1", status: "sent", created_at: "2026-12-16T12:00:00Z" };
  const p = (state: StatusItem["state"], extra: Partial<ProgressItem> = {}): ProgressItem =>
    ({ ...item(state, "o1"), state, unit_price_cents: 1000, preparing_at: null, ready_at: null, delivered_at: null, ...extra });

  it("advances to ready or delivered only when every live item did", () => {
    const step = (...states: StatusItem["state"][]) => orderProgress(order, states.map((x) => p(x)))?.step;
    expect(step("nuevo", "nuevo")).toBe(0);
    expect(step("nuevo", "entregado")).toBe(1);
    expect(step("preparando", "listo")).toBe(1);
    expect(step("listo", "entregado", "anulado")).toBe(2);
    expect(step("entregado", "rechazado")).toBe(3);
    expect(orderProgress(order, [p("anulado"), p("rechazado")])).toBeNull();
  });

  it("uses the first start and the last ready time, only for steps already reached", () => {
    const a = p("listo", { preparing_at: "2026-12-16T12:05:00Z", ready_at: "2026-12-16T12:20:00Z" });
    const b = p("listo", { preparing_at: "2026-12-16T12:03:00Z", ready_at: "2026-12-16T12:15:00Z" });
    expect(orderProgress(order, [a, b])?.times).toEqual([order.created_at, b.preparing_at, a.ready_at, null]);
    expect(orderProgress(order, [a, p("preparando")])?.times[2]).toBeNull();
  });

  it("groups equal lines and leaves voided items out of the total", () => {
    const items = [p("nuevo", { dish_name: "x" }), p("nuevo", { dish_name: "x" }), p("listo", { dish_name: "x" }), p("anulado"), p("rechazado")];
    expect(groupLines(items).map((l) => l.qty)).toEqual([2, 1, 1, 1]);
    expect(liveTotalCents(items)).toBe(3000);
  });
});
