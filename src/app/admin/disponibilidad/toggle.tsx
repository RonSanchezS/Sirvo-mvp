"use client";

import { Ban, CircleCheck } from "lucide-react";

import { availabilityLabel } from "@/lib/catalog";
import { useActionForm } from "@/lib/use-action-form";

import { setAvailabilityAction, type AvailabilityState } from "./actions";

const init: AvailabilityState = { error: null };

/** Interruptor táctil de 48 px o más; el estado va escrito, no solo en color. */
export function AvailabilityToggle({ id, name, available }: { id: string; name: string; available: boolean }) {
  const { state: s, pending, form } = useActionForm(setAvailabilityAction, init);
  const Icon = available ? CircleCheck : Ban;
  return <form {...form}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="available" value={String(!available)} />
    <button type="submit" role="switch" aria-checked={available} aria-label={name} disabled={pending}
      className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-left hover:bg-bg disabled:opacity-60">
      <span className="text-[15px] font-semibold text-ink">{name}</span>
      <span className="flex shrink-0 items-center gap-3">
        <span className={`inline-flex items-center gap-1 text-[13px] font-bold ${available ? "text-ink" : "text-brand-strong"}`}>
          <Icon aria-hidden className={`size-4 ${available ? "text-success" : ""}`} />{availabilityLabel(available)}
        </span>
        <span aria-hidden className={`inline-flex h-7 w-12 items-center rounded-full p-0.5 ${available ? "justify-end bg-success" : "justify-start bg-border"}`}>
          <span className="size-6 rounded-full bg-surface" />
        </span>
      </span>
    </button>
    {s.error && <p role="alert" className="mt-1 text-sm text-brand-strong">{s.error}</p>}
  </form>;
}
