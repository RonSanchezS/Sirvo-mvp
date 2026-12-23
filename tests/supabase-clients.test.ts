import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAdminSupabaseClient } from "../src/lib/supabase/admin";
import { createBrowserSupabaseClient, fetchWithLimit } from "../src/lib/supabase/browser";
import { createServerSupabaseClient } from "../src/lib/supabase/server";

const { cookies, createBrowserClient, createServerClient, createClient } = vi.hoisted(() => ({
  cookies: vi.fn(),
  createBrowserClient: vi.fn(),
  createServerClient: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createBrowserClient, createServerClient }));
vi.mock("@supabase/supabase-js", () => ({ createClient }));
vi.mock("next/headers", () => ({ cookies }));

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-secret-test");
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe("Supabase clients", () => {
  it("uses the public key in the browser", () => {
    createBrowserSupabaseClient();
    expect(createBrowserClient).toHaveBeenCalledExactlyOnceWith("https://supabase.example", "publishable-test", { global: { fetch: fetchWithLimit } });
  });

  it("reports a hung request as a network failure instead of waiting forever", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => new Promise(() => {}));
    const failed = expect(fetchWithLimit("https://supabase.example")).rejects.toThrow("Failed to fetch");
    await vi.advanceTimersByTimeAsync(15_000);
    await failed;
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("uses the secret only for the stateless administrative client", () => {
    createAdminSupabaseClient();
    expect(createClient).toHaveBeenCalledExactlyOnceWith("https://supabase.example", "server-secret-test", {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });

    vi.stubEnv("SUPABASE_SECRET_KEY", undefined);
    expect(() => createAdminSupabaseClient()).toThrow("Falta configurar el cliente administrativo de Supabase.");
  });

  it("adapts server cookies and tolerates a read-only Server Component", async () => {
    const store = {
      getAll: vi.fn(() => [{ name: "auth", value: "before" }]),
      set: vi.fn(),
    };
    cookies.mockResolvedValue(store);
    await createServerSupabaseClient();

    const [url, key, { cookies: adapter }] = createServerClient.mock.calls[0];
    expect([url, key]).toEqual(["https://supabase.example", "publishable-test"]);
    expect(adapter.getAll()).toEqual([{ name: "auth", value: "before" }]);
    const update = [{ name: "auth", value: "after", options: { path: "/", sameSite: "lax" } }];
    adapter.setAll(update);
    expect(store.set).toHaveBeenCalledExactlyOnceWith("auth", "after", { path: "/", sameSite: "lax" });

    store.set.mockImplementation(() => { throw new Error("read-only cookies"); });
    expect(() => adapter.setAll(update)).not.toThrow();
  });
});
