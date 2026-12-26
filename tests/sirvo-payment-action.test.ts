import { afterEach, beforeEach, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/sirvo/create-tenant", () => ({ createTenant: vi.fn() }));
vi.mock("@/lib/sirvo/admin", () => ({ requireSirvoAdmin: () => Promise.resolve({ rpc }) }));

import { paymentAction } from "../src/app/sirvo/actions";

function pay(end: string) {
  const form = new FormData();
  for (const [k, v] of Object.entries({ subscription: "b3900000-0000-4000-8000-000000005001", amount: "250,00", method: "qr",
    reference: "", start: "2026-10-01", end })) form.set(k, v);
  return paymentAction({}, form);
}

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); rpc.mockResolvedValue({ error: null }); });
afterEach(() => vi.useRealTimers());

it("avisa que un periodo vencido no reactiva, según la fecha de Bolivia", async () => {
  vi.setSystemTime("2026-12-02T03:59:00Z"); // 1 de diciembre, 23:59 en La Paz
  expect((await pay("2026-12-01")).success).toMatch(/ya venció/);
  expect((await pay("2026-12-02")).success).toBe("Cobro registrado.");
  vi.setSystemTime("2026-12-02T04:00:00Z");
  expect((await pay("2026-12-02")).success).toMatch(/ya venció/);
});
