import type { ErrorEvent } from "@sentry/nextjs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { sentry } = vi.hoisted(() => ({
  sentry: { captureException: vi.fn(() => "evt-1"), flush: vi.fn(async () => true) },
}));
vi.mock("server-only", () => ({}));
vi.mock("@sentry/nextjs", () => sentry);

import { POST } from "@/app/api/internal/sentry-test/route";
import { scrubBreadcrumb, scrubEvent, scrubString, sentryOptions } from "@/lib/sentry";

describe("scrubString", () => {
  it("quita correos, teléfonos, PIN, query strings y tokens de mesa", () => {
    const out = scrubString(
      "Fallo para ana.perez@example.com tel +591 70012345 PIN 4821 en https://sirvo.app/m/Ab3xYz9?mesa=4&pin=1234",
    );
    expect(out).toBe("Fallo para [email] tel [number] PIN [number] en https://sirvo.app/m/[token]");
  });

  it("conserva UUID, líneas de traza y la ruta /m/[token]", () => {
    const text = "local 3f2b1c4d-9a8e-4b7c-a1d2-e3f4a5b6c7d8 en chunk.js:1234:56 ruta /m/[token]";
    expect(scrubString(text)).toBe(text);
  });
});

describe("scrubEvent", () => {
  it("elimina usuario, cookies, cabeceras, query, cuerpo y claves sensibles", () => {
    const event = {
      message: "PIN inválido 9876 para luis@example.com",
      user: { id: "staff-1", ip_address: "203.0.113.7", email: "luis@example.com" },
      request: {
        method: "POST",
        url: "https://sirvo.app/m/secretoQR?x=1",
        cookies: { "sb-access-token": "abc" },
        headers: { authorization: "Bearer abc", "x-forwarded-for": "203.0.113.7" },
        query_string: "pin=1234",
        data: { pin: "1234" },
      },
      extra: { staff: { name: "Luis Pérez", phone: "70012345", role: "mesero" }, reference: "TRX-998877" },
      exception: { values: [{ type: "Error", value: "join /m/tok-1 falló", stacktrace: { frames: [{ filename: "app:///page.js", lineno: 12 }] } }] },
    } as unknown as ErrorEvent;

    const out = scrubEvent(event) as ErrorEvent;
    const json = JSON.stringify(out);

    expect(out.user).toBeUndefined();
    expect(out.request).toEqual({ method: "POST", url: "https://sirvo.app/m/[token]" });
    expect(out.message).toBe("PIN inválido [number] para [email]");
    expect(out.extra).toEqual({ staff: { name: "[Filtered]", phone: "[Filtered]", role: "mesero" }, reference: "[Filtered]" });
    expect(out.exception?.values?.[0]?.value).toBe("join /m/[token] falló");
    expect(out.exception?.values?.[0]?.stacktrace?.frames?.[0]).toEqual({ filename: "app:///page.js", lineno: 12 });
    for (const pii of ["203.0.113.7", "luis@example.com", "Luis Pérez", "70012345", "secretoQR", "TRX-998877", "Bearer"]) {
      expect(json).not.toContain(pii);
    }
  });

  it("descarta el evento si no puede limpiarlo", () => {
    const broken = { get request() { throw new Error("x"); } } as unknown as ErrorEvent;
    expect(scrubEvent(broken)).toBeNull();
  });

  it("descarta breadcrumbs de consola y limpia las de navegación", () => {
    expect(scrubBreadcrumb({ category: "console", message: "pin 1234" })).toBeNull();
    expect(scrubBreadcrumb({ category: "navigation", data: { from: "/m/abc", to: "/m/abc?pin=1" } })).toEqual({
      category: "navigation", data: { from: "/m/[token]", to: "/m/[token]" },
    });
  });

  it("mantiene sendDefaultPii en false y queda apagado sin DSN", () => {
    expect(sentryOptions.sendDefaultPii).toBe(false);
    expect(sentryOptions.enabled).toBe(Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN));
  });
});

describe("POST /api/internal/sentry-test", () => {
  const request = (secret: string | null) =>
    new Request("http://localhost/api/internal/sentry-test", {
      method: "POST",
      headers: secret === null ? {} : { "x-internal-secret": secret },
    });

  beforeEach(() => {
    vi.stubEnv("INTERNAL_WEBHOOK_SECRET", "s3cret");
    sentry.captureException.mockClear();
  });

  it("rechaza sin el secreto interno", async () => {
    expect((await POST(request(null))).status).toBe(401);
    expect((await POST(request("otro"))).status).toBe(401);
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it("responde 503 si Sentry no está configurado", async () => {
    const enabled = sentryOptions.enabled;
    sentryOptions.enabled = false;
    try {
      expect((await POST(request("s3cret"))).status).toBe(503);
    } finally {
      sentryOptions.enabled = enabled;
    }
  });

  it("captura el error de prueba y devuelve su ID", async () => {
    const enabled = sentryOptions.enabled;
    sentryOptions.enabled = true;
    try {
      const res = await POST(request("s3cret"));
      expect(await res.json()).toEqual({ eventId: "evt-1", delivered: true });
      expect(sentry.captureException).toHaveBeenCalledWith(expect.any(Error), { tags: { sirvo_test: "scrum-40" } });
    } finally {
      sentryOptions.enabled = enabled;
    }
  });
});
