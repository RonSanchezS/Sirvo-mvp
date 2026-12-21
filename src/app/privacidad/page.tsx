import { readFile } from "node:fs/promises";
import path from "node:path";
import { Clock3 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Política de privacidad · Sirvo" };

// El texto no depende de la petición: se lee una sola vez al construir (Next 16, cacheComponents).
const text = await readFile(path.join(process.cwd(), "src/content/legal/politica-de-privacidad.md"), "utf8");

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] bg-bg p-4 sm:p-6">
      <Link href="/" className="inline-flex min-h-12 items-center text-sm font-semibold text-ink underline">Volver</Link>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">Política de privacidad</h1>
      <p role="note" className="mt-2 flex items-center gap-1.5 text-sm text-ink-muted">
        <Clock3 aria-hidden className="size-4 shrink-0" />Pendiente de revisión legal: este texto es un borrador.
      </p>
      <pre className="mt-6 rounded-card border border-border bg-surface p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{text}</pre>
    </main>
  );
}
