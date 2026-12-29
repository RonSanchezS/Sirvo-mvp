"use client";

import { Clock, TimerOff, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { callRpc } from "@/lib/rpc";

export type Recipient = { id: string; name: string; role: string; onShift: boolean };

const ROLE = { mesero: "Mesero", encargado: "Encargado" } as Record<string, string>;

/** F5.2: cabecera "En turno" / "Comenzar turno" y cierre con traspaso de mesas (RN-02). */
export function ShiftControl({ name, onShift, recipients, openTables }: {
  name: string; onShift: boolean; recipients: Recipient[]; openTables: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");

  async function run(name: string, args?: Record<string, unknown>) {
    if (busy) return; // doble toque
    setBusy(true);
    setError(null);
    const res = await callRpc(name, args);
    setBusy(false);
    if (!res.ok) return setError(getErrorMessage(res.code));
    setOpen(false);
    router.refresh();
  }

  // Misma regla que private.finish_shift.
  const fallback = recipients.some((r) => r.role === "encargado") ? "Si no eliges a nadie, pasan al encargado en turno o, si no hay, a otro encargado."
    : recipients.some((r) => r.onShift) ? "Si no eliges a nadie, pasan a otro mesero en turno."
    : "No hay encargado ni otro mesero en turno: si no eliges a nadie, siguen a tu cargo.";

  const identity = (
    <>
      <span aria-hidden="true" className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-strong text-white">
        <User className="size-5" />
        <span className={`absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-surface ${onShift ? "bg-success" : "bg-ink-muted"}`} />
      </span>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[15px] leading-5 font-semibold text-ink"><span className="sr-only">Mesero: </span>{name}</h1>
        <p role="status" className={`truncate text-[13px] leading-4 font-semibold ${onShift ? "text-success" : "text-ink-muted"}`}>
          {onShift ? "En turno" : "Fuera de turno"}
        </p>
      </div>
    </>
  );

  if (!onShift) {
    return (
      <>
      {identity}
      <div className="order-last mt-2 flex basis-full flex-col gap-2 sm:order-none sm:mt-0 sm:basis-auto">
        <button type="button" disabled={busy} onClick={() => void run("start_shift")}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-strong px-5 text-base font-semibold text-white disabled:opacity-60">
          <Clock aria-hidden="true" className="size-5" />
          {busy ? "Comenzando…" : "Comenzar turno"}
        </button>
        {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
      </div>
      </>
    );
  }

  return (
    <>
      {identity}
      <button type="button" onClick={() => { setError(null); setTo(""); setOpen(true); router.refresh(); /* cuenta de mesas al día */ }}
        className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-[13px] font-semibold text-ink">
        <TimerOff aria-hidden="true" className="size-4 text-brand-strong" /> Cerrar turno
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}
          className="max-w-md gap-4 rounded-card border border-border bg-surface p-6 text-ink ring-0 sm:max-w-md">
          <DialogTitle className="text-xl font-black text-ink">{openTables ? "¿Quién recibe tus mesas?" : "¿Cerrar turno?"}</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">
            {!openTables ? "No tienes mesas abiertas a tu cargo." : openTables === 1 ? `Tienes 1 mesa abierta. ${fallback}` : `Tienes ${openTables} mesas abiertas. ${fallback}`}
          </DialogDescription>
          {openTables > 0 && <fieldset className="grid gap-2">
            <legend className="sr-only">Recibe las mesas</legend>
            {[{ id: "", name: "Que lo decida Sirvo", role: "", onShift: false }, ...recipients].map((r) => (
              <label key={r.id || "auto"}
                className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 has-checked:border-brand-strong">
                <input type="radio" name="handover" value={r.id} checked={to === r.id} onChange={() => setTo(r.id)}
                  className="size-5 accent-brand-strong" />
                <span className="flex-1 text-base">
                  {r.name}
                  {r.role && <span className="text-ink-muted"> · {ROLE[r.role] ?? r.role}{r.onShift ? " · en turno" : ""}</span>}
                </span>
              </label>
            ))}
          </fieldset>}
          {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <DialogClose className="min-h-12 rounded-lg border border-border bg-surface text-base font-bold text-ink">Cancelar</DialogClose>
            <button type="button" disabled={busy} onClick={() => void run("close_shift", { p_handover_to: to || null })}
              className="min-h-12 rounded-lg bg-brand-strong text-base font-bold text-white disabled:opacity-60">
              {busy ? "Cerrando…" : "Cerrar turno"}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
