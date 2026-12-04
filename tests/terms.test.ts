import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LEGAL_DOCUMENTS, TERMS_VERSION } from "@/lib/terms";

describe("términos (D23)", () => {
  it("usa la versión 2026-12-01", () => expect(TERMS_VERSION).toBe("2026-12-01"));
  it("los tres documentos existen y están marcados Pendiente de revisión legal", () => {
    expect(LEGAL_DOCUMENTS).toHaveLength(3);
    for (const d of LEGAL_DOCUMENTS) {
      expect(readFileSync(`src/content/legal/${d.file}`, "utf8")).toContain("Pendiente de revisión legal");
    }
  });
});
