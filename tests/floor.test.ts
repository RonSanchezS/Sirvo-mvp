import { describe, expect, it } from "vitest";

import { canOperate, canPay, canRefund, canVoid, elapsed, type FloorData, floorRows, splitReady, TABLE_STATUSES, tableStatus } from "@/lib/floor";

const empty = { calls: [], pending: [], balances: [] };
const s = (id: string, table_id: string, assigned_staff_id: string | null = null) => ({ id, table_id, assigned_staff_id });

describe("tableStatus", () => {
  it("QA-01: muestra los estados de una sesión, con el más urgente primero", () => {
    expect(tableStatus(null, empty)).toBe("libre");
    expect(tableStatus(s("a", "t"), empty)).toBe("abierta");
    expect(tableStatus(s("a", "t"), { ...empty, balances: [{ session_id: "a", balance_cents: 0 }] })).toBe("abierta");
    expect(tableStatus(s("a", "t"), { ...empty, balances: [{ session_id: "a", balance_cents: 100 }] })).toBe("con_saldo");
    expect(tableStatus(s("a", "t"), {
      ...empty, pending: [{ id: "o", session_id: "a" }], balances: [{ session_id: "a", balance_cents: 100 }],
    })).toBe("por_confirmar");
    expect(tableStatus(s("a", "t"), {
      calls: [{ id: "c", session_id: "a", created_at: "" }], pending: [{ id: "o", session_id: "a" }], balances: [],
    })).toBe("llamando");
    const bill = { id: "b", session_id: "a", created_at: "", kind: "cuenta" as const };
    expect(tableStatus(s("a", "t"), { calls: [bill], pending: [{ id: "o", session_id: "a" }], balances: [] })).toBe("pide_cuenta");
    expect(tableStatus(s("a", "t"), { calls: [bill, { ...bill, id: "c", kind: "atencion" }], pending: [], balances: [] })).toBe("llamando");
    expect(Object.values(TABLE_STATUSES)).toEqual(["Llamando", "Pide la cuenta", "Por confirmar", "Con saldo", "Abierta", "Por recoger", "Libre"]);
  });
});

describe("elapsed", () => {
  it("muestra minutos, horas y tolera fechas vacías o un reloj adelantado", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(elapsed("2026-12-06T11:25:00Z", now)).toBe("35 min");
    expect(elapsed("2026-12-06T10:55:00Z", now)).toBe("1 h 5 min");
    expect(elapsed("2026-12-06T12:00:30Z", now)).toBe("<1 min");
    expect(elapsed(null, now)).toBe("");
  });
});

describe("floorRows", () => {
  it("QA-01: pone mis mesas primero y ordena cada grupo por número", () => {
    const data: FloorData = {
      tables: [{ id: "t1", number: 1 }, { id: "t2", number: 2 }, { id: "t3", number: 3 }, { id: "t4", number: 4 }],
      sessions: [s("a", "t1", "otro"), s("b", "t3", "yo"), s("c", "t4", "yo")],
      ...empty,
    };
    const rows = floorRows(data, "yo");
    expect(rows.map((r) => [r.number, r.mine, r.status])).toEqual([
      [3, true, "abierta"], [4, true, "abierta"], [1, false, "abierta"], [2, false, "libre"],
    ]);
  });
});

describe("por recoger", () => {
  it("la marca manda solo sin sesión abierta", () => {
    const since = "2026-12-27T12:00:00Z";
    const data: FloorData = {
      tables: [{ id: "t1", number: 1, needs_clearing_since: since }, { id: "t2", number: 2, needs_clearing_since: since }, { id: "t3", number: 3, needs_clearing_since: null }],
      sessions: [s("a", "t2")],
      ...empty,
    };
    expect(floorRows(data, "yo").map((r) => r.status)).toEqual(["por_recoger", "abierta", "libre"]);
  });
});

describe("splitReady", () => {
  it("SCRUM-48: Listos solo trae mis mesas y cuenta los de otras mesas", () => {
    const data: FloorData = { tables: [{ id: "t1", number: 1 }, { id: "t5", number: 5 }], sessions: [s("a", "t1", "yo"), s("b", "t5", "otro")], ...empty };
    const rows = floorRows(data, "yo");
    const r = splitReady([{ session_id: "a" }, { session_id: "b" }, { session_id: "b" }], rows);
    expect(r).toEqual({ mine: [{ session_id: "a" }], others: 2 });
    expect(splitReady([], rows)).toEqual({ mine: [], others: 0 });
  });
});

describe("permisos", () => {
  it("CA-02: el mesero anula solo en nuevo; encargado y dueño también después", () => {
    expect(canVoid(["mesero"], "nuevo")).toBe(true);
    expect(canVoid(["mesero"], "preparando")).toBe(false);
    expect(canVoid(["encargado"], "listo")).toBe(true);
    expect(canVoid(["dueno"], "entregado")).toBe(true);
    expect(canVoid(["dueno"], "anulado")).toBe(false);
    expect(canVoid(["dueno"], "rechazado")).toBe(false);
    expect(canVoid(["cajero"], "nuevo")).toBe(false);
  });

  it("el cajero ve la grilla pero no opera", () => {
    expect(canOperate(["cajero"])).toBe(false);
    expect(canOperate(["cajero", "mesero"])).toBe(true);
  });

  it("F5.5: cobran todos menos cocina; devuelven solo encargado y dueño", () => {
    for (const r of ["mesero", "cajero", "encargado", "dueno"]) expect(canPay([r])).toBe(true);
    expect(canPay(["cocina"])).toBe(false);
    expect(canRefund(["encargado"])).toBe(true);
    expect(canRefund(["dueno"])).toBe(true);
    expect(canRefund(["mesero", "cajero"])).toBe(false);
  });
});
