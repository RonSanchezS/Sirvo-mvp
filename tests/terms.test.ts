import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LEGAL_DOCUMENTS, TERMS_VERSION } from "@/lib/terms";

describe("términos (D23)", () => {
  it("usa la versión 2026-12-23", () => expect(TERMS_VERSION).toBe("2026-12-23"));
  it("los tres documentos existen y no tienen partes sin completar", () => {
    expect(LEGAL_DOCUMENTS).toHaveLength(3);
    for (const d of LEGAL_DOCUMENTS) {
      const text = readFileSync(`src/content/legal/${d.file}`, "utf8");
      expect(text).toContain(`Versión ${TERMS_VERSION}`);
      expect(text).not.toMatch(/borrador|pendiente de|por definir|\[[^\]]*\]/i);
    }
  });
});
