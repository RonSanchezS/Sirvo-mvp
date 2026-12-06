"use client";

import { Ban, Banknote, CircleCheck, Clock, Minus, Plus, Trash2, UtensilsCrossed } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type CartItem, cartTotalCents, clearOrderKey, formatCountdown, getOrderKey, isExpired, msUntilExpiry, type RefreshResult,
  submitMessage, type SubmitResult,
} from "@/lib/cart";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";

import { CARD, ScreenHeader } from "./ui";

const RETRY_MSG = "No pudimos enviar el pedido. Toca Reintentar.";

/** Carrito del comensal: cantidades, quitar, total congelado y aviso de vencimiento (RN-03, CA-03). */
export function Cart({ items, sessionId, tableNumber, names, onChange, onClose }: {
  items: CartItem[]; sessionId: string; tableNumber: number; names: Map<string, string>; onChange: () => Promise<void> | void; onClose: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [soldOut, setSoldOut] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState("");

  // shortcut: el reloj es el del dispositivo; el servidor decide el vencimiento real, un reloj desfasado solo adelanta o retrasa el aviso.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function run(name: string, args: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const res = await callRpc<RefreshResult>(name, args);
    if (!res.ok) setError(getErrorMessage(res.code));
    else if (name === "refresh_cart") setSoldOut(new Set(res.data?.sold_out ?? []));
    await onChange();
    setBusy(false);
  }

  // D19: tres reintentos (1, 2 y 4 s) solo ante errores de red o 5xx, siempre con la misma clave. Si fallan, el botón sirve de "Reintentar".
  async function submit() {
    setBusy(true);
    setError("");
    setSent("");
    const key = getOrderKey(sessionStorage, sessionId);
    const send = () => callRpc<SubmitResult>("submit_order", { p_session: sessionId, p_idempotency_key: key });
    let res = await send();
    for (let wait = 1000; !res.ok && res.retryable && wait <= 4000; wait *= 2) {
      await new Promise((r) => setTimeout(r, wait));
      res = await send();
    }
    if (res.ok && res.data) {
      clearOrderKey(sessionStorage, sessionId);
      setSent(submitMessage(res.data.status));
    } else if (!res.ok) {
      setError(res.retryable ? RETRY_MSG : getErrorMessage(res.code));
      if (res.code === "cart_expired") {
        const r = await callRpc<RefreshResult>("refresh_cart", { p_session: sessionId });
        if (r.ok) setSoldOut(new Set(r.data?.sold_out ?? []));
      }
    }
    await onChange();
    setBusy(false);
  }

  const expired = items.some((i) => isExpired(i, now));
  const left = msUntilExpiry(items, now);

  // Stitch "Revisar Pedido – Mesa 5" con F0.2: un solo total, sin propina ni tarjeta.
  return (
    <div role="dialog" aria-modal="true" aria-label="Carrito" className="fixed inset-0 z-20 overflow-y-auto bg-bg">
      <ScreenHeader title="Tu pedido" tableNumber={tableNumber} onBack={onClose} />
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4 pb-32">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={onClose}
            className="-ml-1 inline-flex min-h-11 items-center gap-1 px-1 text-[13px] font-semibold text-brand-strong">
            <Plus aria-hidden="true" className="size-[18px]" />Agregar más
          </button>
          {!expired && left !== null && (
            <p role="timer" aria-live="off" className="inline-flex items-center gap-1 text-[13px] text-ink-muted">
              <Clock aria-hidden="true" className="size-4" />Reserva vigente: {formatCountdown(left)}
            </p>
          )}
        </div>

        {sent && (
          <p role="status" className={`${CARD} flex items-center gap-2 p-4 text-lg font-semibold text-ink`}>
            <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-brand-strong" />{sent}
          </p>
        )}
        {!items.length && !sent && <p className="py-8 text-center text-ink-muted">Tu carrito está vacío.</p>}
        {expired && (
          <div role="alert" className={`${CARD} flex flex-col gap-3 p-4`}>
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Clock aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />Tu reserva venció. Confirma la disponibilidad
            </p>
            <Button className="h-12 rounded-xl text-[15px] font-bold" disabled={busy} onClick={() => void run("refresh_cart", { p_session: sessionId })}>
              Confirmar disponibilidad
            </Button>
          </div>
        )}

        <ul className="flex flex-col gap-2">
          {items.map((i) => {
            const out = soldOut.has(i.id);
            const locked = busy || out || isExpired(i, now);
            const name = names.get(i.dish_id) ?? "Plato";
            return (
              <li key={i.id} data-testid={`carrito-${names.get(i.dish_id) ?? i.dish_id}`} className={`${CARD} flex flex-col gap-2 p-4`}>
                <p className="text-lg font-semibold text-ink">{name}</p>
                {out && (
                  <p className="inline-flex items-center gap-1 text-sm font-semibold text-brand-strong">
                    <Ban aria-hidden="true" className="size-4" />Agotado: quítalo para continuar.
                  </p>
                )}
                <div className="mt-1 flex items-center justify-between">
                  <div className="flex items-center gap-1 rounded-lg bg-bg p-1">
                    <button type="button" aria-label="Menos" disabled={locked || i.qty <= 1}
                      onClick={() => void run("update_cart_item", { p_item: i.id, p_qty: i.qty - 1 })}
                      className="flex size-11 items-center justify-center rounded-md bg-surface text-ink disabled:opacity-40">
                      <Minus aria-hidden="true" className="size-[18px]" />
                    </button>
                    <span className="px-2 text-[13px] font-semibold text-ink"><span className="sr-only">Cantidad: </span>{i.qty}</span>
                    <button type="button" aria-label="Más" disabled={locked || i.qty >= 20}
                      onClick={() => void run("update_cart_item", { p_item: i.id, p_qty: i.qty + 1 })}
                      className="flex size-11 items-center justify-center rounded-md bg-surface text-ink disabled:opacity-40">
                      <Plus aria-hidden="true" className="size-[18px]" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold tracking-tight text-ink">{formatBs(i.unit_price_cents * i.qty)}</span>
                    <button type="button" aria-label={`Quitar ${name}`} disabled={busy}
                      onClick={() => void run("remove_cart_item", { p_item: i.id })}
                      className="flex size-11 items-center justify-center rounded-full text-ink-muted hover:bg-bg hover:text-brand-strong disabled:opacity-40">
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {error && <p role="alert" className="font-semibold text-brand-strong">{error}</p>}

        {items.length > 0 && (
          <div className={`${CARD} flex items-baseline justify-between p-4`}>
            <span className="text-lg font-semibold text-ink">Total</span>
            <span className="text-2xl font-bold tracking-tight text-brand">{formatBs(cartTotalCents(items, soldOut))}</span>
          </div>
        )}

        <p className="flex items-center gap-2 rounded-card bg-surface p-4 text-[13px] text-ink-muted">
          <Banknote aria-hidden="true" className="size-5 shrink-0" />Pagas al final, en efectivo o con QR.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 border-t border-border bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          <Button className="h-[52px] w-full gap-2 rounded-xl text-lg font-semibold"
            disabled={busy || !items.length || expired || items.some((i) => soldOut.has(i.id))} onClick={() => void submit()}>
            <UtensilsCrossed aria-hidden="true" className="size-[22px]" />
            {error === RETRY_MSG ? "Reintentar" : "Enviar pedido"}
          </Button>
        </div>
      </div>
    </div>
  );
}
