"use client";

import { useActionState } from "react";

import { availabilityLabel } from "@/lib/catalog";

import { setAvailabilityAction, type AvailabilityState } from "./actions";

const init: AvailabilityState = { error: null };

/** Interruptor táctil de 48 px o más; el estado va escrito, no solo en color. */
export function AvailabilityToggle({ id, name, available }: { id: string; name: string; available: boolean }) {
  const [s, action, pending] = useActionState(setAvailabilityAction, init);
  return <form action={action}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="available" value={String(!available)} />
    <button type="submit" role="switch" aria-checked={available} aria-label={name} disabled={pending}
      className="flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border p-3 text-left disabled:opacity-60">
      <span className="font-medium">{name}</span>
      <span className="flex items-center gap-2">
        <span aria-hidden className={`inline-flex h-7 w-12 items-center rounded-full p-0.5 ${available ? "justify-end bg-primary" : "justify-start bg-input"}`}>
          <span className="size-6 rounded-full bg-background" />
        </span>
        <span className="min-w-24 text-right text-sm font-semibold">{availabilityLabel(available)}</span>
      </span>
    </button>
    {s.error && <p role="alert" className="mt-1 text-sm text-brand-strong">{s.error}</p>}
  </form>;
}
