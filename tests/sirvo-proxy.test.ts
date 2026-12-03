import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "../src/proxy";

const { createServerClient } = vi.hoisted(() => ({ createServerClient: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient }));
afterEach(() => { createServerClient.mockReset(); vi.unstubAllEnvs(); });
function setup(user: string | null, isAdmin: boolean) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "public-key");
  const maybeSingle = vi.fn().mockResolvedValue({ data: isAdmin ? { user_id: user } : null, error: null });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  createServerClient.mockReturnValue({ auth: { getClaims: vi.fn().mockResolvedValue({ data: user ? { claims: { sub: user } } : null, error: null }) }, from: vi.fn().mockReturnValue({ select }) });
}
describe("protección del backoffice", () => {
  it("devuelve 404 sin sesión", async () => { setup(null, false); expect((await proxy(new NextRequest("https://sirvo.example/sirvo"))).status).toBe(404); });
  it("devuelve 404 a un usuario sin permiso", async () => { setup("user", false); expect((await proxy(new NextRequest("https://sirvo.example/sirvo/clientes"))).status).toBe(404); });
  it("permite continuar al administrador", async () => { setup("admin", true); expect((await proxy(new NextRequest("https://sirvo.example/sirvo"))).status).toBe(200); });
  it("oculta la ruta sin configuración", async () => { vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined); vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined); expect((await proxy(new NextRequest("https://sirvo.example/sirvo"))).status).toBe(404); });
});