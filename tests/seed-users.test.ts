import { describe, expect, it } from "vitest";

import { isLocalUrl, seedUsers } from "../scripts/seed-users.ts";

describe("seed-users (RN-05)", () => {
  it.each(["http://127.0.0.1:54321", "http://localhost:54321", "http://[::1]:54321"])("acepta %s", (url) => {
    expect(isLocalUrl(url)).toBe(true);
  });

  it.each(["https://abc.supabase.co", "http://localhost.evil.com", "http://127.0.0.1.evil.com", "no-url", ""])(
    "se niega con %j sin crear usuarios",
    async (url) => {
      expect(isLocalUrl(url)).toBe(false);
      await expect(seedUsers(url, "secret")).rejects.toThrow(/solo corre contra Supabase local/);
    },
  );
});
