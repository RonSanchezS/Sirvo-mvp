import { describe, expect, it, vi } from "vitest";

vi.mock("@supabase/ssr", () => ({ createBrowserClient: vi.fn() }));

import { hasBrowserSession } from "@/lib/supabase/browser";

const client = (session: unknown) => ({ auth: { getSession: async () => ({ data: { session } }) } }) as never;

describe("hasBrowserSession", () => {
  it("con sesión deja leer", async () => {
    expect(await hasBrowserSession(client({ access_token: "x" }))).toBe(true);
  });

  it("sin sesión evita lecturas que saldrían como anon (42501)", async () => {
    expect(await hasBrowserSession(client(null))).toBe(false);
  });
});
