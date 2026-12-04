"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  type CartItem, cartTotalCents, clearOrderKey, formatCountdown, getOrderKey, isExpired, msUntilExpiry, type RefreshResult,
  submitMessage, type SubmitResult,
} from "@/lib/cart";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";

const RETRY_MSG = "No pudimos enviar el pedido. Toca Reintentar.";

/** Carrito del comensal: cantidades, quitar, total congelado y aviso de vencimiento (RN-03, CA-03). */
export function Cart({ items, sessionId, names, onChange, onClose }: {
  items: CartItem[]; sessionId: string; names: Map<string, string>; onChange: () => Promise<void> | void; onClose: () => void;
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

  return (
    <div role="dialog" aria-modal="true" aria-label="Carrito" className="fixed inset-0 z-20 overflow-y-auto bg-background p-6">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">Tu carrito</h2>
        {sent && <p role="status" className="font-semibold">{sent}</p>}
        {!items.length && !sent && <p>Tu carrito está vacío.</p>}
        {expired ? (
          <div role="alert" className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
            <p className="font-semibold">Tu reserva venció. Confirma la disponibilidad</p>
            <Button disabled={busy} onClick={() => void run("refresh_cart", { p_session: sessionId })}>Confirmar disponibilidad</Button>
          </div>
        ) : (
          left !== null && <p role="timer" aria-live="off">Reserva vigente: {formatCountdown(left)}</p>
        )}
        <ul className="flex flex-col gap-3">
          {items.map((i) => {
            const out = soldOut.has(i.id);
            const locked = busy || out || isExpired(i, now);
            return (
              <li key={i.id} data-testid={`carrito-${names.get(i.dish_id) ?? i.dish_id}`} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
                <p className="font-medium text-ink">{names.get(i.dish_id) ?? "Plato"} · {formatBs(i.unit_price_cents * i.qty)}</p>
                {out && <p className="text-sm font-semibold">Agotado: quítalo para continuar.</p>}
                <div className="flex items-center gap-3">
                  <Button type="button" variant="outline" aria-label="Menos" disabled={locked || i.qty <= 1}
                    onClick={() => void run("update_cart_item", { p_item: i.id, p_qty: i.qty - 1 })}>−</Button>
                  <span aria-label="Cantidad">{i.qty}</span>
                  <Button type="button" variant="outline" aria-label="Más" disabled={locked || i.qty >= 20}
                    onClick={() => void run("update_cart_item", { p_item: i.id, p_qty: i.qty + 1 })}>+</Button>
                  <Button type="button" variant="outline" disabled={busy} onClick={() => void run("remove_cart_item", { p_item: i.id })}>Quitar</Button>
                </div>
              </li>
            );
          })}
        </ul>
        {error && <p role="alert" className="font-semibold">{error}</p>}
        <p className="text-lg font-semibold text-ink">Total: {formatBs(cartTotalCents(items, soldOut))}</p>
        <Button size="lg" disabled={busy || !items.length || expired || items.some((i) => soldOut.has(i.id))} onClick={() => void submit()}>
          {error === RETRY_MSG ? "Reintentar" : "Enviar pedido"}
        </Button>
        <Button size="lg" variant="outline" onClick={onClose}>Cerrar</Button>
      </div>
    </div>
  );
}
