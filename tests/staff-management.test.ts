import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { derivePassword, staffEmail, validatePin } from "../src/lib/pin";
import {
  BAN_DURATION, createStaff, deactivateStaff, resetStaffPin, temporaryPin, type StaffDeps,
} from "../src/lib/staff-management";

beforeEach(() => vi.stubEnv("STAFF_PIN_PEPPER", "pepper-test"));
afterEach(() => vi.unstubAllEnvs());

const ok = (data: unknown = null) => Promise.resolve({ data, error: null });
const input = { name: " Ana ", phone: "70000001", roles: ["mesero", "cajero"] };

function deps(over: { rpc?: StaffDeps["rpc"]; auth?: Partial<StaffDeps["auth"]> } = {}) {
  const d = {
    rpc: vi.fn(over.rpc ?? (() => ok())),
    auth: {
      createUser: vi.fn(() => Promise.resolve({ data: { user: { id: "auth-1" } }, error: null })),
      updateUserById: vi.fn(() => Promise.resolve({ error: null })),
      deleteUser: vi.fn(() => Promise.resolve({ error: null })),
      ...over.auth,
    },
  };
  return d as typeof d & StaffDeps;
}
const names = (d: ReturnType<typeof deps>) => d.rpc.mock.calls.map((c) => c[0]);

describe("createStaff", () => {
  it("crea fila, usuario de Auth con correo sintético y clave derivada, y los vincula", async () => {
    const d = deps();
    const r = await createStaff(d, "local-1", input, () => "s-1", () => "482913");
    expect(r).toEqual({ ok: true, pin: "482913" });
    expect(d.rpc).toHaveBeenNthCalledWith(1, "staff_create",
      { p_id: "s-1", p_local: "local-1", p_name: "Ana", p_phone: "70000001", p_roles: ["mesero", "cajero"] });
    expect(d.auth.createUser).toHaveBeenCalledWith(
      { email: staffEmail("s-1"), password: derivePassword("s-1", "482913"), email_confirm: true });
    expect(d.rpc).toHaveBeenNthCalledWith(2, "staff_link_auth", { p_id: "s-1", p_auth_user_id: "auth-1" });
    expect(d.auth.deleteUser).not.toHaveBeenCalled();
  });

  it.each([
    [{ ...input, phone: "123" }], [{ ...input, roles: [] }], [{ ...input, roles: ["dueno"] }], [{ ...input, name: "  " }],
  ])("rechaza datos inválidos sin tocar la base ni Auth", async (bad) => {
    const d = deps();
    expect((await createStaff(d, "l", bad)).ok).toBe(false);
    expect(d.rpc).not.toHaveBeenCalled();
    expect(d.auth.createUser).not.toHaveBeenCalled();
  });

  it("si la base rechaza (encargado creando encargado) no crea nada en Auth", async () => {
    const d = deps({ rpc: () => Promise.resolve({ data: null, error: { code: "P0001", message: "forbidden" } }) });
    const r = await createStaff(d, "l", { ...input, roles: ["encargado"] });
    expect(r).toEqual({ ok: false, error: "No tienes permiso para realizar esta acción." });
    expect(d.auth.createUser).not.toHaveBeenCalled();
  });

  it("teléfono duplicado se informa", async () => {
    const d = deps({ rpc: () => Promise.resolve({ data: null, error: { code: "23505", message: "dup" } }) });
    expect(await createStaff(d, "l", input)).toEqual({ ok: false, error: "Ya existe una persona con ese celular en este local." });
  });

  it("CA-03: si falla crear el usuario de Auth, descarta la fila provisional", async () => {
    const d = deps({ auth: { createUser: vi.fn(() => Promise.resolve({ data: { user: null }, error: new Error("boom") })) } });
    expect((await createStaff(d, "l", input, () => "s-1")).ok).toBe(false);
    expect(names(d)).toEqual(["staff_create", "staff_discard"]);
    expect(d.rpc).toHaveBeenLastCalledWith("staff_discard", { p_id: "s-1" });
  });

  it("CA-03: si falla el vínculo, borra el usuario de Auth y la fila", async () => {
    const d = deps({ rpc: (name) => name === "staff_link_auth"
      ? Promise.resolve({ data: null, error: { code: "XX000", message: "x" } }) : ok() });
    expect((await createStaff(d, "l", input, () => "s-1")).ok).toBe(false);
    expect(d.auth.deleteUser).toHaveBeenCalledWith("auth-1");
    expect(names(d)).toEqual(["staff_create", "staff_link_auth", "staff_discard"]);
  });

  it.each([["mesero"], ["cocina"]])("CA-05: sin STAFF_PIN_PEPPER (%s) falla de forma controlada y no crea ninguna fila", async (role) => {
    vi.stubEnv("STAFF_PIN_PEPPER", "");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps();
    expect(await createStaff(d, "l", { ...input, roles: [role] }, () => "s-1", () => "482913"))
      .toEqual({ ok: false, error: "No se creó la cuenta: falta configurar el PIN del personal en el servidor. Avisa a Sirvo." });
    expect(d.rpc).not.toHaveBeenCalled();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("482913");
    spy.mockRestore();
  });

  it("CA-02/03: si Auth lanza una excepción, descarta la fila provisional", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps({ auth: { createUser: vi.fn(() => Promise.reject(new Error("network down 482913"))) } });
    expect((await createStaff(d, "l", input, () => "s-1", () => "482913")).ok).toBe(false);
    expect(names(d)).toEqual(["staff_create", "staff_discard"]);
    expect(JSON.stringify(spy.mock.calls)).not.toContain("482913");
    spy.mockRestore();
  });

  it("CA-02: si el vínculo lanza una excepción, borra Auth y la fila; un fallo al compensar no escapa", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = deps({
      rpc: (name) => (name === "staff_link_auth" ? Promise.reject(new Error("x")) : ok()),
      auth: { deleteUser: vi.fn(() => Promise.reject(new Error("y"))) },
    });
    expect((await createStaff(d, "l", input, () => "s-1")).ok).toBe(false);
    expect(d.auth.deleteUser).toHaveBeenCalledWith("auth-1");
    expect(names(d)).toEqual(["staff_create", "staff_link_auth", "staff_discard"]);
    spy.mockRestore();
  });

  it("CA-04: tras un fallo compensado se puede reintentar con el mismo celular", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const createUser = vi.fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue({ data: { user: { id: "auth-2" } }, error: null });
    const d = deps({ auth: { createUser } });
    expect((await createStaff(d, "l", input, () => "s-1")).ok).toBe(false);
    expect((await createStaff(d, "l", input, () => "s-2", () => "482913")).ok).toBe(true);
    expect(names(d)).toEqual(["staff_create", "staff_discard", "staff_create", "staff_link_auth"]);
    spy.mockRestore();
  });
});

describe("resetStaffPin", () => {
  it("autoriza en la base y aplica la clave derivada del PIN temporal en Auth", async () => {
    const d = deps({ rpc: () => ok("auth-9") });
    expect(await resetStaffPin(d, "s-9", () => "573901")).toEqual({ ok: true, pin: "573901" });
    expect(d.rpc).toHaveBeenCalledWith("staff_reset_pin", { p_id: "s-9" });
    expect(d.auth.updateUserById).toHaveBeenCalledWith("auth-9", { password: derivePassword("s-9", "573901") });
  });

  it("si la base niega el permiso, no cambia la clave en Auth", async () => {
    const d = deps({ rpc: () => Promise.resolve({ data: null, error: { code: "P0001", message: "forbidden" } }) });
    expect((await resetStaffPin(d, "s-9")).ok).toBe(false);
    expect(d.auth.updateUserById).not.toHaveBeenCalled();
  });
});

describe("deactivateStaff", () => {
  it("desactiva y banea al usuario de Auth", async () => {
    const d = deps({ rpc: () => ok("auth-9") });
    expect(await deactivateStaff(d, "s-9")).toEqual({ ok: true });
    expect(d.auth.updateUserById).toHaveBeenCalledWith("auth-9", { ban_duration: BAN_DURATION });
  });

  it("informa si el ban falla", async () => {
    const d = deps({ rpc: () => ok("auth-9"), auth: { updateUserById: vi.fn(() => Promise.resolve({ error: new Error("x") })) } });
    expect((await deactivateStaff(d, "s-9")).ok).toBe(false);
  });
});

it("temporaryPin genera 6 dígitos que pasan la validación de PIN", () => {
  for (let i = 0; i < 200; i++) {
    const pin = temporaryPin();
    expect(pin).toMatch(/^\d{6}$/);
    expect(validatePin(pin).ok).toBe(true);
  }
});
