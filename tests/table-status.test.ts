import { describe, expect, it } from "vitest";

import { groupByOrder, itemStatusLabel, type StatusItem, type StatusOrder } from "@/lib/table-status";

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
});
