import { describe, expect, it } from "vitest";

import { joinErrorMessage } from "@/lib/join";

describe("joinErrorMessage", () => {
  it("shows QR no válido for an unknown token", () => expect(joinErrorMessage("not_found")).toBe("QR no válido"));
  it("falls back to the translated message", () => expect(joinErrorMessage("forbidden")).toBe("No tienes permiso para realizar esta acción."));
  it("hides unknown codes", () => expect(joinErrorMessage("unknown")).toBe("Falló el servidor. Intenta de nuevo en un momento."));
});
