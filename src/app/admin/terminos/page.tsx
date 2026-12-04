import { readFile } from "node:fs/promises";
import path from "node:path";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { hasAcceptedCurrentTerms } from "@/lib/auth/terms";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { LEGAL_DOCUMENTS } from "@/lib/terms";

import { AcceptForm } from "./form";

async function Terms() {
  await connection();
  const { data } = await (await createServerSupabaseClient()).auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) redirect("/admin/ingresar");
  if (await hasAcceptedCurrentTerms(userId)) redirect("/admin");
  const docs = await Promise.all(LEGAL_DOCUMENTS.map(async (d) => ({
    ...d, text: await readFile(path.join(process.cwd(), "src/content/legal", d.file), "utf8"),
  })));
  return <>
    <h1 className="text-2xl font-semibold text-ink">Términos y condiciones</h1>
    <p role="note" className="mt-2 text-sm text-ink-muted">Pendiente de revisión legal: estos textos son borradores.</p>
    {docs.map((d) => <section key={d.file} aria-label={d.title} className="mt-6">
      <h2 className="text-lg font-semibold text-ink">{d.title}</h2>
      <p className="text-xs text-ink-muted">Pendiente de revisión legal</p>
      <pre className="mt-2 whitespace-pre-wrap rounded-lg border p-4 font-sans text-sm text-ink">{d.text}</pre>
    </section>)}
    <AcceptForm />
  </>;
}

export default function TermsPage() {
  return <main className="mx-auto w-full max-w-2xl p-6"><Suspense><Terms /></Suspense></main>;
}
