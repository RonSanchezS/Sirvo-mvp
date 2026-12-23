import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireSirvoAdmin, createUser, deleteUser, rpc } = vi.hoisted(() => ({
  requireSirvoAdmin: vi.fn(), createUser: vi.fn(), deleteUser: vi.fn(), rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/sirvo/admin", () => ({ requireSirvoAdmin }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabaseClient: () => ({ auth: { admin: { createUser, deleteUser } } }),
}));
import { createTenant } from "@/lib/sirvo/create-tenant";

const input = {
  organization: "Empresa", local: "Local", slug: "local", owner: "Dueño",
  email: "dueno@example.org", phone: "70000000", planId: "11111111-1111-4111-8111-111111111111",
  period: "mensual" as const, founder: true,
};
beforeEach(() => {
  vi.resetAllMocks();
  requireSirvoAdmin.mockResolvedValue({ rpc });
  createUser.mockResolvedValue({ data: { user: { id: "owner-id" } }, error: null });
  deleteUser.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ error: null });
});
describe("alta de clientes", () => {
  it("autoriza antes de crear y entrega una contraseña temporal de 12 caracteres", async () => {
    const result = await createTenant(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.password).toHaveLength(12);
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({
      email: input.email, password: result.password, email_confirm: true,
      user_metadata: { must_change_password: true },
    }));
    expect(requireSirvoAdmin.mock.invocationCallOrder[0]).toBeLessThan(createUser.mock.invocationCallOrder[0]);
    expect(rpc).toHaveBeenCalledWith("sirvo_create_tenant", expect.objectContaining({ p_auth_user_id: "owner-id" }));
  });
  it("compensa un fallo confirmado de base de datos", async () => {
    rpc.mockResolvedValue({ error: { code: "23505" } });
    expect(await createTenant(input)).toEqual({ ok: false, error: "slug_taken" });
    expect(deleteUser).toHaveBeenCalledWith("owner-id");
    rpc.mockResolvedValue({ error: { code: "P0001" } });
    expect(await createTenant(input)).toEqual({ ok: false, error: "creation" });
  });
  it("dice qué dato falla y si el correo ya existe", async () => {
    expect(await createTenant({ ...input, phone: "123" })).toEqual({ ok: false, error: "invalid", field: "phone" });
    createUser.mockResolvedValue({ data: { user: null }, error: { code: "email_exists" } });
    expect(await createTenant(input)).toEqual({ ok: false, error: "email_taken" });
    expect(rpc).not.toHaveBeenCalled();
  });
  it("no borra una cuenta si el resultado de la RPC es incierto", async () => {
    rpc.mockResolvedValue({ error: { code: "PGRST000" } });
    expect(await createTenant(input)).toEqual({ ok: false, error: "reconciliation" });
    expect(deleteUser).not.toHaveBeenCalled();
  });
  it("notifica un fallo de compensación", async () => {
    rpc.mockResolvedValue({ error: { code: "23505" } });
    deleteUser.mockResolvedValue({ error: new Error("unavailable") });
    expect(await createTenant(input)).toEqual({ ok: false, error: "reconciliation" });
  });
});