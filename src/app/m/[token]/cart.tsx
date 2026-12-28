"use client";

import { Ban, Banknote, CircleCheck, Clock, MapPin, Minus, Plus, ReceiptText, Trash2, Utensils } from "lucide-react";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";

import { Pop } from "@/components/motion/pop";
import { Screen } from "@/components/motion/screen";
import { Button } from "@/components/ui/button";
import {
  type CartItem, cartTotalCents, clearOrderKey, formatCountdown, getOrderKey, isExpired, msUntilExpiry, type RefreshResult,
  submitMessage, type SubmitResult,
} from "@/lib/cart";
import { getPosition } from "@/lib/geo";
import { dinerErrorMessage } from "@/lib/join";
import { formatBs } from "@/lib/money";
import { CONFIRM, FADE, LIST_ITEM, SPRING } from "@/lib/motion";
import { callRpc } from "@/lib/rpc";

import { CARD, ScreenHeader } from "./ui";

const RETRY_MSG = "El pedido no se envió: falló la conexión. Toca Reintentar.";

export type CartLine = CartItem & {
  removed_ingredients: string[]; extras: { name: string; price_cents: number }[]; notes: string | null; allergens: string[]; allergy_note: string | null;
};

/** Carrito del comensal: cantidades, quitar, total congelado y aviso de vencimiento (RN-03, CA-03). */
export function Cart({ items, sessionId, tableNumber, names, detail, imageUrl, askLocation, onLocated, onChange, onClose, onStatus }: {
  items: CartLine[]; sessionId: string; tableNumber: number; names: Map<string, string>;
  detail: (item: CartLine) => string; imageUrl: (dishId: string) => string | null;
  /** El local acepta directo a quien comprueba que está ahí. */
  askLocation: boolean; onLocated: () => void; onChange: () => Promise<void> | void; onClose: () => void;
  /** Tras enviar, el siguiente paso es seguir el pedido. */
  onStatus: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [soldOut, setSoldOut] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState("");
  const [located, setLocated] = useState(false);

  async function shareLocation() {
    setLocating(true);
    setLocationNote("");
    const position = await getPosition();
    if (!position.ok) setLocationNote(position.error);
    else {
      const { lat, lng, accuracy } = position.value;
      const res = await callRpc<boolean>("verify_location", { p_session: sessionId, p_lat: lat, p_lng: lng, p_accuracy: accuracy });
      if (!res.ok) setLocationNote(dinerErrorMessage(res.code));
      else if (!res.data) setLocationNote("Tu celular aparece lejos del local. Puedes pedir igual: el mesero confirmará tu pedido.");
      else { setLocated(true); onLocated(); }
    }
    setLocating(false);
  }

  // Las reservas vencen con la hora del servidor. Muchos celulares tienen la hora mal: sin corregirla, uno adelantado
  // vería todo vencido y no podría enviar nunca. La cabecera Date de la propia app da la hora real (al segundo).
  const skew = useRef(0);
  useEffect(() => {
    fetch("/sw.js", { method: "HEAD", cache: "no-store" }).then((r) => {
      const server = Date.parse(r.headers.get("date") ?? "");
      if (server) { skew.current = server - Date.now(); setNow(server); }
    }, () => {});
    const timer = setInterval(() => setNow(Date.now() + skew.current), 1000);
    return () => clearInterval(timer);
  }, []);

  async function run(name: string, args: Record<string, unknown>) {
    setBusy(true);
    setError("");
    const res = await callRpc<RefreshResult>(name, args);
    if (!res.ok) setError(dinerErrorMessage(res.code));
    else if (name === "refresh_cart") setSoldOut(new Set(res.data?.sold_out ?? []));
    await onChange();
    setBusy(false);
  }

  // D19: tres reintentos (1, 2 y 4 s) solo ante errores de red o 5xx, siempre con la misma clave. Si fallan, el botón sirve de "Reintentar".
  async function submit() {
    setBusy(true);
    setSending(true);
    setError("");
    setSent("");
    const key = getOrderKey(sessionStorage, sessionId, items.map((i) => `${i.id}:${i.qty}`).join(","));
    // Lo que se ve en pantalla: si otra pestaña cambió el carrito, el servidor no lo envía (cart_changed).
    const expected = items.map(({ id, qty, unit_price_cents }) => ({ id, qty, unit_price_cents }));
    const send = () => callRpc<SubmitResult>("submit_order", { p_session: sessionId, p_idempotency_key: key, p_expected: expected });
    let res = await send();
    for (let wait = 1000; !res.ok && res.retryable && wait <= 4000; wait *= 2) {
      await new Promise((r) => setTimeout(r, wait));
      res = await send();
    }
    if (res.ok && res.data) {
      clearOrderKey(sessionStorage, sessionId);
      setSent(submitMessage(res.data.status));
    } else if (!res.ok) {
      setError(res.retryable ? RETRY_MSG : dinerErrorMessage(res.code));
      if (res.code === "cart_expired") {
        const r = await callRpc<RefreshResult>("refresh_cart", { p_session: sessionId });
        if (r.ok) setSoldOut(new Set(r.data?.sold_out ?? []));
      }
    }
    if (res.ok || !res.retryable) await onChange();
    setBusy(false);
    setSending(false);
  }

  const expired = items.some((i) => isExpired(i, now));
  const left = msUntilExpiry(items, now);

  // Stitch "Revisar Pedido – Mesa 5" con F0.2: un solo total, sin propina ni tarjeta.
  return (
    <Screen label="Carrito" onClose={onClose} footer={
      <div className="border-t border-border bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          {sent && !items.length ? (
            <Button className="h-[52px] w-full gap-2 rounded-xl text-lg font-semibold" onClick={onStatus}>
              <ReceiptText aria-hidden="true" className="size-[22px]" />Ver estado del pedido
            </Button>
          ) : (
            <Button className="h-[52px] w-full gap-2 rounded-xl text-lg font-semibold"
              disabled={busy || !items.length || items.some((i) => soldOut.has(i.id))} onClick={() => void submit()}>
              <Utensils aria-hidden="true" className="size-[22px]" />
              {sending ? "Enviando…" : error === RETRY_MSG ? "Reintentar" : "Enviar pedido"}
            </Button>
          )}
        </div>
      </div>
    }>
      <ScreenHeader title="Tu pedido" tableNumber={tableNumber} onBack={onClose} />
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-2 pb-6">
        <div className="-mb-1 flex items-center justify-between gap-2">
          <button type="button" onClick={onClose}
            className="-ml-1 inline-flex min-h-12 items-center gap-1 px-1 text-[13px] font-semibold text-brand-strong">
            <Plus aria-hidden="true" className="size-[18px]" />Agregar más
          </button>
          {!expired && left !== null && (
            <p role="timer" aria-live="off" className="inline-flex items-center gap-1 text-[13px] text-ink-muted">
              <Clock aria-hidden="true" className="size-4" />Guardamos tus platos por {formatCountdown(left)}
            </p>
          )}
        </div>

        {sent && (
          <m.p role="status" variants={CONFIRM} initial="initial" animate="animate" className={`${CARD} flex items-center gap-2 p-4 text-lg font-semibold text-ink`}>
            <m.span className="inline-flex" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING.pop, delay: 0.12 }}>
              <CircleCheck aria-hidden="true" className="size-6 shrink-0 text-success" />
            </m.span>{sent}
          </m.p>
        )}
        {!items.length && !sent && <p className="py-8 text-center text-ink-muted">Tu pedido está vacío.</p>}
        {expired && (
          <div role="alert" className={`${CARD} flex flex-col gap-3 p-4`}>
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Clock aria-hidden="true" className="size-5 shrink-0 text-brand-strong" />Pasó el tiempo de reserva. Confirma que tus platos siguen disponibles.
            </p>
            <Button className="h-12 rounded-xl text-[15px] font-bold" disabled={busy} onClick={() => void run("refresh_cart", { p_session: sessionId })}>
              Confirmar disponibilidad
            </Button>
          </div>
        )}

        <ul className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
          {items.map((i) => {
            const out = soldOut.has(i.id);
            const locked = busy || out || isExpired(i, now);
            const name = names.get(i.dish_id) ?? "Plato";
            const text = detail(i);
            const src = imageUrl(i.dish_id);
            return (
              <m.li key={i.id} layout="position" variants={LIST_ITEM} initial="initial" animate="animate" exit="exit"
                transition={{ layout: SPRING.layout }} data-testid={`carrito-${names.get(i.dish_id) ?? i.dish_id}`} className={`${CARD} flex flex-col gap-2 p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-lg leading-6 font-semibold text-ink">{name}</p>
                    {text && <p className="mt-0.5 text-[13px] leading-snug break-words text-ink-muted">{text}</p>}
                  </div>
                  {src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" loading="lazy" className="size-16 shrink-0 rounded-lg bg-bg object-cover" />
                  )}
                </div>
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
                    <span role="status" aria-atomic="true" className="px-2 text-[13px] font-semibold text-ink"><span className="sr-only">Cantidad: </span><Pop value={i.qty}>{i.qty}</Pop></span>
                    <button type="button" aria-label="Más" disabled={locked || i.qty >= 20}
                      onClick={() => void run("update_cart_item", { p_item: i.id, p_qty: i.qty + 1 })}
                      className="flex size-11 items-center justify-center rounded-md bg-surface text-ink disabled:opacity-40">
                      <Plus aria-hidden="true" className="size-[18px]" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Pop value={i.unit_price_cents * i.qty} className="text-lg font-bold tracking-tight text-ink">{formatBs(i.unit_price_cents * i.qty)}</Pop>
                    <button type="button" aria-label={`Quitar ${name}`} disabled={busy}
                      onClick={() => void run("remove_cart_item", { p_item: i.id })}
                      className="-mr-3 flex size-12 items-center justify-center rounded-full text-ink-muted hover:bg-bg hover:text-brand-strong disabled:opacity-40">
                      <Trash2 aria-hidden="true" className="size-5" />
                    </button>
                  </div>
                </div>
              </m.li>
            );
          })}
          </AnimatePresence>
        </ul>

        {error && <p role="alert" className="font-semibold text-brand-strong">{error}</p>}

        {located && items.length > 0 && (
          <p role="status" className={`${CARD} flex items-center gap-2 p-4 text-sm font-semibold text-ink`}>
            <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-success" />Ubicación comprobada: tu pedido irá directo a cocina.
          </p>
        )}
        {askLocation && items.length > 0 && (
          <div className={`${CARD} flex flex-col gap-3 p-4`}>
            <p className="flex items-start gap-2 text-sm text-ink">
              <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-strong" />
              <span><strong>¿Quieres que tu pedido entre más rápido?</strong> Comparte tu ubicación para comprobar que estás en el local. No la guardamos. Si prefieres no hacerlo, el mesero confirmará tu pedido.</span>
            </p>
            <Button variant="outline" className="h-12 rounded-xl text-[15px] font-bold" disabled={locating} onClick={() => void shareLocation()}>
              {locating ? "Comprobando…" : "Compartir ubicación"}
            </Button>
            {locationNote && <p role="alert" className="text-sm font-semibold text-brand-strong">{locationNote}</p>}
          </div>
        )}

        <AnimatePresence initial={false}>
          {items.length > 0 && (
            <m.div key="total" layout="position" variants={FADE} initial="initial" animate="animate" exit="exit"
              transition={{ layout: SPRING.layout }} className={`${CARD} flex items-baseline justify-between p-4`}>
              <span className="text-lg font-semibold text-ink">Total</span>
              <Pop value={cartTotalCents(items, soldOut)} className="text-2xl font-bold tracking-tight text-brand">{formatBs(cartTotalCents(items, soldOut))}</Pop>
            </m.div>
          )}
        </AnimatePresence>

        <m.p layout="position" transition={{ layout: SPRING.layout }} className="flex items-center gap-2 rounded-card bg-border/50 p-4 text-[13px] text-ink-muted">
          <Banknote aria-hidden="true" className="size-5 shrink-0" />Pagas al final, en efectivo o con QR.
        </m.p>
      </div>
    </Screen>
  );
}
