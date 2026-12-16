"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { catalogAction, type CatalogState } from "./actions";

const init: CatalogState = { error: null };

/** Formulario genérico: la intención viaja en un campo oculto; confirmText pide confirmación antes de enviar. */
export function CatalogForm({ intent, id, submit, confirmText, className, primary, children }: {
  intent: string; id?: string; submit: string; confirmText?: string; className?: string; primary?: boolean; children?: React.ReactNode;
}) {
  const [s, action, pending] = useActionState(catalogAction, init);
  return <form action={action} className={className ?? "mt-2 flex flex-wrap items-end gap-2"}
    onSubmit={confirmText ? (e) => { if (!confirm(confirmText)) e.preventDefault(); } : undefined}>
    <input type="hidden" name="intent" value={intent} />
    {id && <input type="hidden" name="id" value={id} />}
    {children}
    <Button type="submit" variant={primary ? "default" : "outline"} disabled={pending}
      className={`min-h-12 rounded-xl px-4 text-[13px] font-semibold ${confirmText ? "text-brand-strong" : ""}`}>{submit}</Button>
    {s.error && <p role="alert" className="basis-full text-sm text-brand-strong">{s.error}</p>}
    {s.done && <p role="status" className="basis-full text-sm text-ink-muted">{s.done}</p>}
  </form>;
}
