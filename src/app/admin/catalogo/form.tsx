"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";

import { catalogAction, type CatalogState } from "./actions";

const init: CatalogState = { error: null };

/** Formulario genérico: la intención viaja en un campo oculto; confirmText pide confirmación antes de enviar. */
export function CatalogForm({ intent, id, submit, confirmText, className, children }: {
  intent: string; id?: string; submit: string; confirmText?: string; className?: string; children?: React.ReactNode;
}) {
  const [s, action, pending] = useActionState(catalogAction, init);
  return <form action={action} className={className ?? "mt-2 flex flex-wrap items-end gap-2"}
    onSubmit={confirmText ? (e) => { if (!confirm(confirmText)) e.preventDefault(); } : undefined}>
    <input type="hidden" name="intent" value={intent} />
    {id && <input type="hidden" name="id" value={id} />}
    {children}
    <Button type="submit" variant="outline" disabled={pending} className="min-h-12">{submit}</Button>
    {s.error && <p role="alert" className="basis-full text-sm text-brand-strong">{s.error}</p>}
    {s.done && <p role="status" className="basis-full text-sm">{s.done}</p>}
  </form>;
}
