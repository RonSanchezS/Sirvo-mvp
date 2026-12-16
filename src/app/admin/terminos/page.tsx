import { readFile } from "node:fs/promises";
import path from "node:path";
import { Clock3 } from "lucide-react";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { hasAcceptedCurrentTerms } from "@/lib/auth/terms";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { LEGAL_DOCUMENTS } from "@/lib/terms";

import { card, cardBar, pillWarn } from "../styles";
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
    <h1 className="text-2xl font-bold tracking-tight text-ink">Términos y condiciones</h1>
    <p role="note" className="mt-2 text-sm text-ink-muted">Pendiente de revisión legal: estos textos son borradores.</p>
    {docs.map((d) => <section key={d.file} aria-label={d.title} className={`${card} mt-6 overflow-hidden`}>
      <div className={cardBar}>
      <h2 className="text-lg font-semibold text-ink">{d.title}</h2>
      <p className={pillWarn}><Clock3 aria-hidden className="size-3.5" />Pendiente de revisión legal</p></div>
      <pre tabIndex={0} className="max-h-96 overflow-y-auto p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{d.text}</pre>
    </section>)}
    <AcceptForm />
  </>;
}

export default function TermsPage() {
  return <main className="mx-auto w-full max-w-3xl p-4 sm:p-6"><Suspense><Terms /></Suspense></main>;
}
