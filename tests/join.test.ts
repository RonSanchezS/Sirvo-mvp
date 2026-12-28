import { describe, expect, it } from "vitest";

import { dinerErrorMessage, joinErrorMessage } from "@/lib/join";

it("tells the diner that the cart changed and to send it again", () =>
  expect(dinerErrorMessage("cart_changed")).toBe("Tu pedido cambió en otra pestaña. Revisa el total y envíalo de nuevo."));

describe("joinErrorMessage", () => {
  it("shows QR no válido for an unknown token", () => expect(joinErrorMessage("not_found")).toBe("QR no válido"));
  it("falls back to the translated message", () => expect(joinErrorMessage("forbidden")).toBe("No tienes permiso para realizar esta acción."));
  it("hides unknown codes", () => expect(joinErrorMessage("unknown")).toBe("Falló el servidor. Intenta de nuevo en un momento."));
});
