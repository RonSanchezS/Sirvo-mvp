"use client";

import { Button } from "@/components/ui/button";
import { useActionForm } from "@/lib/use-action-form";

import { catalogAction, type CatalogState } from "./actions";

const init: CatalogState = { error: null };

/** Formulario genérico: la intención viaja en un campo oculto; confirmText pide confirmación antes de enviar. */
export function CatalogForm({ intent, id, submit, confirmText, className, primary, children }: {
  intent: string; id?: string; submit: string; confirmText?: string; className?: string; primary?: boolean; children?: React.ReactNode;
}) {
  const { state: s, done, pending, form } = useActionForm(catalogAction, init, confirmText);
  return <form {...form} className={className ?? "mt-2 flex flex-wrap items-end gap-2"}>
    <input type="hidden" name="intent" value={intent} />
    {id && <input type="hidden" name="id" value={id} />}
    {children}
    <Button type="submit" variant={primary ? "default" : "outline"} disabled={pending}
      className={`min-h-12 rounded-lg px-4 text-[13px] font-semibold ${confirmText ? "text-brand-strong" : ""}`}>{submit}</Button>
    {s.error && <p role="alert" className="basis-full text-sm text-brand-strong">{s.error}</p>}
    {done && <p role="status" className="basis-full text-sm text-ink-muted">{s.done}</p>}
  </form>;
}
