"use client";

import { Clock, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { getErrorMessage } from "@/lib/errors";
import { callRpc } from "@/lib/rpc";

export type Recipient = { id: string; name: string; role: string; onShift: boolean };

const ROLE = { mesero: "Mesero", encargado: "Encargado", dueno: "Dueño" } as Record<string, string>;
const FALLBACK = "Si no eliges a nadie, pasan al encargado en turno; si no hay, a un encargado o al dueño.";

/** F5.2: cabecera "En turno" / "Comenzar turno" y cierre con traspaso de mesas (RN-02). */
export function ShiftControl({ onShift, recipients, openTables }: { onShift: boolean; recipients: Recipient[]; openTables: number }) {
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

  if (!onShift) {
    return (
      <div className="flex flex-col gap-2">
        <button type="button" disabled={busy} onClick={() => void run("start_shift")}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-strong px-5 text-base font-semibold text-white disabled:opacity-60">
          <Clock aria-hidden="true" className="size-5" />
          {busy ? "Comenzando…" : "Comenzar turno"}
        </button>
        {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p role="status" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface px-4 text-base font-semibold text-ink">
        <span aria-hidden="true" className="size-2.5 rounded-full bg-[#2E7D32]" /> En turno
      </p>
      <button type="button" onClick={() => { setError(null); setTo(""); setOpen(true); }}
        className="inline-flex min-h-12 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-base font-semibold text-ink">
        <LogOut aria-hidden="true" className="size-5 text-brand-strong" /> Cerrar turno
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent showCloseButton={false}
          className="max-w-md gap-4 rounded-card border border-border bg-surface p-6 text-ink ring-0 sm:max-w-md">
          <DialogTitle className="text-xl font-black text-ink">¿Quién recibe tus mesas?</DialogTitle>
          <DialogDescription className="text-base text-ink-muted">
            {openTables === 1 ? "Tienes 1 mesa abierta." : `Tienes ${openTables} mesas abiertas.`} {FALLBACK}
          </DialogDescription>
          <fieldset className="grid gap-2">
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
          </fieldset>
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
    </div>
  );
}
