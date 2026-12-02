import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { config, proxy } from "../src/proxy";

const { createServerClient } = vi.hoisted(() => ({ createServerClient: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createServerClient }));

afterEach(() => {
  createServerClient.mockReset();
  vi.unstubAllEnvs();
});

describe("Supabase proxy", () => {
  it("validates claims and forwards refreshed cookies plus cache headers", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-test");
    const request = new NextRequest("https://sirvo.example/mesero", {
      headers: { cookie: "session=stale" },
    });
    const getClaims = vi.fn();

    createServerClient.mockImplementation((_url, _key, { cookies }) => {
      getClaims.mockImplementation(async () => {
        expect(cookies.getAll()).toEqual([{ name: "session", value: "stale" }]);
        cookies.setAll(
          [{ name: "session", value: "fresh", options: { path: "/", httpOnly: true, sameSite: "lax" } }],
          { "Cache-Control": "private, no-store", Expires: "0", Pragma: "no-cache" },
        );
        cookies.setAll([{ name: "obsolete", value: "", options: { path: "/", maxAge: 0 } }], {});
      });
      return { auth: { getClaims } };
    });

    const response = await proxy(request);

    expect(getClaims).toHaveBeenCalledTimes(1);
    expect(request.cookies.get("session")?.value).toBe("fresh");
    expect(response.cookies.get("session")).toMatchObject({ value: "fresh", httpOnly: true, sameSite: "lax" });
    expect(response.cookies.get("obsolete")).toMatchObject({ value: "", maxAge: 0 });
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Expires")).toBe("0");
    expect(response.headers.get("Pragma")).toBe("no-cache");
    expect(response.headers.get("x-middleware-request-cookie")).toContain("session=fresh");
  });

  it("keeps an unconfigured public preview available without contacting Supabase", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", undefined);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", undefined);

    const response = await proxy(new NextRequest("https://sirvo.example/"));

    expect(response.status).toBe(200);
    expect(createServerClient).not.toHaveBeenCalled();
  });

  it.each([
    "/_next/static/chunk.js",
    "/_next/image?url=asset.png",
    "/favicon.ico",
    "/sw.js",
    "/manifest.webmanifest",
    "/icons/app",
    "/photos/silpancho.webp",
    "/photos/SILPANCHO.PNG",
  ])("skips %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(false);
  });

  it.each(["/", "/mesero", "/sirvo", "/api/orders"])("matches %s", (url) => {
    expect(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url })).toBe(true);
  });
});
