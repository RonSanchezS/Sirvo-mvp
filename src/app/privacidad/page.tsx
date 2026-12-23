import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";

import { LegalText } from "@/components/legal-text";

export const metadata: Metadata = { title: "Política de privacidad · Sirvo" };

// El texto no depende de la petición: se lee una sola vez al construir (Next 16, cacheComponents).
const text = await readFile(path.join(process.cwd(), "src/content/legal/politica-de-privacidad.md"), "utf8");

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] bg-bg p-4 sm:p-6">
      {/* Sin "Volver": "/" lleva al ingreso del personal; el comensal vuelve con el botón atrás del navegador. */}
      <h1 className="text-2xl font-bold tracking-tight text-ink">Política de privacidad</h1>
      <div className="mt-6 rounded-card border border-border bg-surface p-4"><LegalText text={text} /></div>
    </main>
  );
}
