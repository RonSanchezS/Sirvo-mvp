"use client";

import { Check, CircleCheck, Minus, Plus } from "lucide-react";
import { useState } from "react";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { clearOrderKey, getOrderKey } from "@/lib/cart";
import { parsePriceCents } from "@/lib/catalog";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { FADE_IN } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";
import { splitEqual, sumItems } from "@/lib/split";
import type { StatusItem } from "@/lib/table-status";

import { BTN, CANCEL, DANGER, DIALOG, REASON, SECONDARY } from "./styles";

export type BillItem = StatusItem & { unit_price_cents: number; qty: number };
type Method = "efectivo" | "qr";

const RETRY_MSG = "Falló la conexión y no sabemos si se registró. Reintenta con los mismos datos o vuelve a la cuenta para revisar el saldo.";
const AMOUNT_MSG = "Escribe un monto válido en Bs, por ejemplo 25 o 25,50.";
const FIELD = "min-h-12 w-full rounded-card border border-border bg-bg px-3 text-base font-normal text-ink";
const PANEL = `${DIALOG} max-h-[90dvh] overflow-y-auto`;
/** Atajo elegido: mismo relleno que el método de pago, más un check (el estado no depende solo del color). */
const PICKED = "border-brand-strong bg-brand-strong text-white hover:bg-brand-strong";
/** SECONDARY y PICKED no se suman: los dos fijan fondo y texto, y ganaba el fondo claro con el texto blanco. */
const shortcut = (on: boolean) => (on ? `${BTN} border ${PICKED}` : SECONDARY);

/** Partes que faltan cobrar en esta sesión de mesa: el diálogo se cierra entre un pago y otro. */
const partsKey = (sessionId: string) => `sirvo:partes:${sessionId}`;

/** Centavos -> texto editable sin separador de miles, que parsePriceCents vuelve a leer. */
const toInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

/** D19: la clave se crea una vez por intención y se reusa en los reintentos (1, 2 y 4 s) y al volver a tocar el botón,
 * hasta el ok o un error de negocio. Un doble toque o un reintento nunca crea un segundo pago. */
async function sendOnce(scope: string, intent: string, send: (key: string) => ReturnType<typeof callRpc>): Promise<string | null> {
  const key = getOrderKey(sessionStorage, scope, intent);
  let res = await send(key);
  for (let wait = 1000; !res.ok && res.retryable && wait <= 4000; wait *= 2) {
    await new Promise((r) => setTimeout(r, wait));
    res = await send(key);
  }
  if (res.ok || !res.retryable) clearOrderKey(sessionStorage, scope);
  return res.ok ? null : res.retryable ? RETRY_MSG : getErrorMessage(res.code);
}

function MethodPicker({ value, onChange }: { value: Method; onChange: (m: Method) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-base font-semibold text-ink">Método</legend>
      <div className="grid grid-cols-2 gap-2">
        {([["efectivo", "Efectivo"], ["qr", "QR"]] as const).map(([id, label]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`min-h-12 rounded-lg border text-base font-semibold ${value === id ? "border-brand-strong bg-brand-strong text-white" : "border-border bg-surface text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** F5.5: cobro parcial o total en efectivo o QR. Los atajos solo rellenan el monto; el servidor valida el saldo. */
export function PaymentDialog({ open, onOpenChange, sessionId, tableNumber, balance, items, paid, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; sessionId: string; tableNumber: number; balance: number;
  items: BillItem[]; onDone: (msg: string) => void;
  /** Platos ya cobrados "Por ítems": se ven tachados y no se pueden volver a elegir. */
  paid: string[];
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("efectivo");
  const [reference, setReference] = useState("");
  const [parts, setParts] = useState(2);
  const [mode, setMode] = useState<"todo" | "partes" | "items" | null>(null); // atajo elegido; null = monto a mano
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Cada apertura empieza de cero: un monto de la vez anterior no coincide con el saldo de ahora.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open && error !== RETRY_MSG) {
      setAmount(""); setReference(""); setPicked([]); setMode(null); setMethod("efectivo"); setError("");
      // Solo se abre con un toque, así que esto nunca corre en el servidor.
      setParts(Number(sessionStorage.getItem(partsKey(sessionId))) || 2);
    }
  }
  const billable = items.filter((i) => i.state !== "anulado" && i.state !== "rechazado");
  const split = balance > 0 ? splitEqual(balance, parts) : [];

  // Con "Partes iguales" elegido, cambiar la cantidad de partes recalcula el monto.
  function changeParts(n: number) {
    setParts(n);
    if (mode === "partes" && balance > 0) setAmount(toInput(splitEqual(balance, n)[0]));
  }

  function toggle(id: string) {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    setAmount(toInput(sumItems(billable, next)));
  }

  async function submit() {
    if (busy) return;
    const cents = parsePriceCents(amount);
    if (!cents.ok || cents.value <= 0) return setError(AMOUNT_MSG);
    setBusy(true);
    setError("");
    // Por ítems se envían los platos y el servidor calcula el monto; así quedan marcados como pagados.
    const byItems = mode === "items" && picked.length > 0;
    const intent = byItems ? `${method}:${picked.join(",")}:${reference.trim()}` : `${method}:${cents.value}:${reference.trim()}`;
    const failure = await sendOnce(`pago-${sessionId}`, intent, (key) => byItems
      ? callRpc("register_item_payment", {
        p_session: sessionId, p_method: method, p_items: picked, p_reference: reference.trim() || null, p_idempotency_key: key,
      })
      : callRpc("register_payment", {
        p_session: sessionId, p_method: method, p_amount_cents: cents.value, p_reference: reference.trim() || null, p_idempotency_key: key,
      }));
    setBusy(false);
    if (failure) return setError(failure);
    // El método vuelve a Efectivo: el siguiente pago no hereda el QR del anterior sin que el mesero lo vea.
    setAmount(""); setReference(""); setPicked([]); setMode(null); setMethod("efectivo");
    // Tras pagar una parte, el resto se reparte entre los que faltan (4 partes → quedan 3).
    if (mode === "partes" && parts > 1) sessionStorage.setItem(partsKey(sessionId), String(parts - 1));
    else if (mode === "partes" || mode === "todo") sessionStorage.removeItem(partsKey(sessionId));
    onDone(`Pago registrado: ${formatBs(cents.value)}.`);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent showCloseButton={false} className={PANEL}>
        <DialogTitle className="text-xl font-black text-ink">Cobrar mesa {tableNumber}</DialogTitle>
        <DialogDescription className="text-base text-ink">
          Saldo: <span className="font-bold">{formatBs(balance)}</span>
        </DialogDescription>

        <fieldset disabled={busy || error === RETRY_MSG} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
          <div className="flex flex-col gap-2">
            <span className="text-base font-semibold text-ink">Atajos</span>
            <button type="button" disabled={balance <= 0} aria-pressed={mode === "todo"}
              onClick={() => { setMode("todo"); setPicked([]); setAmount(toInput(balance)); }}
              className={shortcut(mode === "todo")}>
              {mode === "todo" && <Check aria-hidden="true" className="size-5 shrink-0" />}Todo el saldo · {formatBs(Math.max(balance, 0))}
            </button>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Menos partes" disabled={parts <= 1} onClick={() => changeParts(parts - 1)}
                className={`${SECONDARY} w-12 shrink-0 px-0`}>
                <Minus aria-hidden="true" className="size-5" />
              </button>
              <button type="button" disabled={!split.length} aria-pressed={mode === "partes"}
                onClick={() => { setMode("partes"); setPicked([]); setAmount(toInput(split[0])); }}
                className={`${shortcut(mode === "partes")} min-w-0 flex-1`}>
                {mode === "partes" && <Check aria-hidden="true" className="size-5 shrink-0" />}Partes iguales ({parts})
              </button>
              <button type="button" aria-label="Más partes" disabled={parts >= 20} onClick={() => changeParts(parts + 1)}
                className={`${SECONDARY} w-12 shrink-0 px-0`}>
                <Plus aria-hidden="true" className="size-5" />
              </button>
            </div>
            {split.length > 0 && <p className="text-sm text-ink-muted">{split.map((p) => formatBs(p)).join(" · ")}</p>}
            <button type="button" aria-pressed={mode === "items"} aria-expanded={mode === "items"}
              onClick={() => { setMode(mode === "items" ? null : "items"); if (mode !== "items") setAmount(picked.length ? toInput(sumItems(billable, picked)) : ""); }}
              className={shortcut(mode === "items")}>
              {mode === "items" && <Check aria-hidden="true" className="size-5 shrink-0" />}Por ítems
            </button>
            {mode === "items" && (
              <ul aria-label="Ítems a cobrar" className={`flex flex-col gap-1 ${FADE_IN}`}>
                {billable.map((i) => {
                  const done = paid.includes(i.id);
                  return (
                    <li key={i.id}>
                      <label className={`flex min-h-12 items-center gap-3 text-base ${done ? "text-ink-muted" : "text-ink"}`}>
                        <input type="checkbox" checked={done || picked.includes(i.id)} disabled={done} onChange={() => toggle(i.id)}
                          className="size-5 shrink-0 accent-brand-strong disabled:opacity-50" />
                        <span className={`min-w-0 flex-1 truncate ${done ? "line-through" : ""}`}>{i.dish_name} · {i.portion_name}</span>
                        {done
                          ? <span className="flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-sm font-semibold text-success"><CircleCheck aria-hidden="true" className="size-4" />Pagado</span>
                          : <span className="shrink-0">{formatBs(i.unit_price_cents * i.qty)}</span>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <label className="flex flex-col gap-2 text-base font-semibold text-ink">
            Monto (Bs)
            <input value={amount} onChange={(e) => { setAmount(e.target.value); if (mode) { setMode(null); setPicked([]); } }} inputMode="decimal" autoComplete="off" placeholder="0,00" className={FIELD} />
          </label>
          <MethodPicker value={method} onChange={setMethod} />
          <label className="flex flex-col gap-2 text-base font-semibold text-ink">
            Referencia (opcional)
            <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} autoComplete="off" className={FIELD} />
          </label>
        </fieldset>

        {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <DialogClose disabled={busy} className={CANCEL}>{error === RETRY_MSG ? "Volver a la cuenta" : "Cancelar"}</DialogClose>
          <button type="button" disabled={busy || !amount.trim()} onClick={() => void submit()} className={DANGER}>
            {busy ? "Registrando…" : error === RETRY_MSG ? "Reintentar" : "Registrar pago"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** D14: devolución de un plato anulado o rechazado cuando el saldo quedó negativo; solo encargado o dueño. */
export function RefundDialog({ open, onOpenChange, sessionId, tableNumber, balance, items, onDone }: {
  open: boolean; onOpenChange: (o: boolean) => void; sessionId: string; tableNumber: number; balance: number;
  items: BillItem[]; onDone: (msg: string) => void;
}) {
  const refundable = items.filter((i) => i.state === "anulado" || i.state === "rechazado");
  const [itemId, setItemId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method>("efectivo");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function pick(i: BillItem) {
    setItemId(i.id);
    setAmount(toInput(Math.min(i.unit_price_cents * i.qty, -balance)));
  }

  async function submit() {
    if (busy || !itemId || !reason.trim()) return;
    const cents = parsePriceCents(amount);
    if (!cents.ok || cents.value <= 0) return setError(AMOUNT_MSG);
    setBusy(true);
    setError("");
    const failure = await sendOnce(`devolucion-${sessionId}`, `${itemId}:${method}:${cents.value}`, (key) => callRpc("register_refund", {
      p_session: sessionId, p_item_id: itemId, p_method: method, p_amount: cents.value, p_reason: reason.trim(), p_key: key,
    }));
    setBusy(false);
    if (failure) return setError(failure);
    setItemId(""); setAmount(""); setReason(""); setMethod("efectivo");
    onDone(`Devolución registrada: ${formatBs(cents.value)}.`);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o); }}>
      <DialogContent showCloseButton={false} className={PANEL}>
        <DialogTitle className="text-xl font-black text-ink">Devolución mesa {tableNumber}</DialogTitle>
        <DialogDescription className="text-base text-ink">
          A devolver como máximo: <span className="font-bold">{formatBs(-balance)}</span>. El motivo queda en la auditoría.
        </DialogDescription>
        <fieldset disabled={busy || error === RETRY_MSG} className="flex min-w-0 flex-col gap-4 disabled:opacity-60">
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-2 text-base font-semibold text-ink">Plato anulado o rechazado</legend>
            {refundable.map((i) => (
              <label key={i.id} className="flex min-h-12 items-center gap-3 text-base text-ink">
                <input type="radio" name="refund-item" checked={itemId === i.id} onChange={() => pick(i)} className="size-5 shrink-0 accent-brand-strong" />
                <span className="min-w-0 flex-1 truncate">{i.dish_name} · {i.portion_name}</span>
                <span className="shrink-0">{formatBs(i.unit_price_cents * i.qty)}</span>
              </label>
            ))}
            {!refundable.length && <p className="text-base text-ink-muted">No hay platos anulados ni rechazados en esta mesa.</p>}
        </fieldset>
        <label className="flex flex-col gap-2 text-base font-semibold text-ink">
          Monto (Bs)
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="0,00" className={FIELD} />
        </label>
        <MethodPicker value={method} onChange={setMethod} />
        <label className="flex flex-col gap-2 text-base font-semibold text-ink">
          Motivo
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={200} required className={REASON} />
        </label>
        </fieldset>
        {error && <p role="alert" className="text-sm font-semibold text-brand-strong">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <DialogClose disabled={busy} className={CANCEL}>{error === RETRY_MSG ? "Volver a la cuenta" : "Cancelar"}</DialogClose>
          <button type="button" disabled={busy || !itemId || !amount.trim() || !reason.trim()} onClick={() => void submit()} className={DANGER}>
            {busy ? "Registrando…" : error === RETRY_MSG ? "Reintentar" : "Registrar devolución"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
