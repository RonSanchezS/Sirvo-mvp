"use client";

import { Banknote, BellRing, ReceiptText, Share2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Screen } from "@/components/motion/screen";
import { Button } from "@/components/ui/button";
import { SkeletonList } from "@/components/ui/skeleton";
import { buildShareText, groupAccountItems, portionText, whatsappUrl, type Account } from "@/lib/account";
import { dinerErrorMessage } from "@/lib/join";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

import { CARD, ScreenHeader } from "./ui";

/** "Tu cuenta" (F3.7): ítems válidos, saldo, QR de cobro, datos fiscales con consentimiento y comprobante por WhatsApp. */
export function AccountView({ sessionId, localName, tableNumber, onClose }: {
  sessionId: string; localName: string; tableNumber: number; onClose: () => void;
}) {
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState(false);
  const [nit, setNit] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false); // RN-02: nace desmarcada
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [billAsked, setBillAsked] = useState<boolean | null>(null); // null mientras avisa
  const [attempt, setAttempt] = useState(0); // "Reintentar" vuelve a leer la cuenta y a avisar

  // Abrir la cuenta es "Pedir la cuenta": avisa al mesero. call_waiter es idempotente, así que reabrirla no repite el aviso.
  useEffect(() => {
    void callRpc("call_waiter", { p_session: sessionId, p_kind: "cuenta" }).then((res) => setBillAsked(res.ok));
  }, [sessionId, attempt]);

  // Se vuelve a leer sola: otro comensal pide o el mesero cobra una parte con esta pantalla abierta.
  useEffect(() => {
    let first = true; // los datos fiscales solo se rellenan una vez: no se pisa lo que se está escribiendo
    const load = () => void callRpc<Account>("get_account", { p_session: sessionId }).then((res) => {
      if (!res.ok || !res.data) return setError(true);
      const f = res.data.fiscal;
      setError(false);
      setAccount(res.data);
      if (f && first) { setNit(f.nit_ci); setName(f.razon_social); setPhone(f.phone ?? ""); setConsent(f.phone_consent); }
      first = false;
    });
    load();
    const timer = setInterval(load, 15_000);
    return () => clearInterval(timer);
  }, [sessionId, attempt]);
  const retry = () => { setBillAsked(null); setAttempt((n) => n + 1); };

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const res = await callRpc("save_fiscal_data", {
      p_session: sessionId, p_nit_ci: nit, p_razon_social: name, p_phone: phone, p_phone_consent: consent,
    });
    setBusy(false);
    const droppedPhone = res.ok && !consent && !!phone.trim();
    if (res.ok && !consent) setPhone("");
    setMsg(!res.ok ? dinerErrorMessage(res.code)
      : droppedPhone ? "Datos guardados. No guardamos tu celular porque no marcaste el permiso." : "Datos guardados.");
  }

  const qrUrl = account?.qr_path
    ? createBrowserSupabaseClient().storage.from("local-assets").getPublicUrl(account.qr_path).data.publicUrl
    : null;
  const input = "h-12 w-full rounded-lg border border-border bg-bg px-3 text-sm text-ink focus:bg-surface focus:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  const field = "flex flex-col gap-1 text-[11px] font-bold tracking-wide text-ink-muted";

  // "Tu cuenta": sin diseño en Stitch; sigue las tarjetas de "Revisar Pedido" (F0.2: sin propina, sin tarjeta).
  return (
    <Screen label="Tu cuenta" layer="z-30" onClose={onClose}>
      <ScreenHeader title="Tu cuenta" tableNumber={tableNumber} onBack={onClose} backLabel="Cerrar" />
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4 pb-8">
        {billAsked !== null && (
          <p role={billAsked ? "status" : "alert"} className={`${CARD} flex items-center gap-2 p-3 text-sm font-semibold text-ink`}>
            <BellRing aria-hidden="true" className={`size-5 shrink-0 ${billAsked ? "text-success" : "text-brand-strong"}`} />
            <span className="flex-1">{billAsked ? "Avisamos al mesero que pides la cuenta." : "No pudimos avisar al mesero."}</span>
            {!billAsked && <button type="button" onClick={retry} className="min-h-12 shrink-0 px-2 font-bold text-brand-strong underline">Reintentar</button>}
          </p>
        )}
        {error && (
          <p role="alert" className={`${CARD} flex items-center gap-2 p-3 font-semibold text-ink`}>
            <span className="flex-1">No pudimos cargar la cuenta.</span>
            <button type="button" onClick={retry} className="min-h-12 shrink-0 px-2 font-bold text-brand-strong underline">Reintentar</button>
          </p>
        )}
        {!account && !error && <SkeletonList label="Cargando…" rows={2} itemClassName="h-[220px]" />}
        {account && (
          <>
            <section aria-label="Detalle" className={`${CARD} flex flex-col gap-3 p-4`}>
              <h3 className="text-[15px] font-semibold text-ink">Detalle de cuenta</h3>
              {!account.items.length && <p className="text-sm text-ink-muted">Aún no hay consumos.</p>}
              <ul className="flex flex-col gap-1.5">
                {groupAccountItems(account.items).map(({ item: i, qty }) => (
                  <li key={i.id} className="flex justify-between gap-2 text-sm text-ink">
                    <span>{qty > 1 && <span className="font-semibold">{qty}× </span>}{i.dish_name}{portionText(i.portion_name) && ` · ${i.portion_name}`}</span>
                    <span className="shrink-0 font-semibold">{formatBs(i.unit_price_cents * qty)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-1 border-t border-border pt-3 text-sm text-ink-muted">
                <p className="flex justify-between"><span>Total</span><span className="font-semibold text-ink">{formatBs(account.total_cents)}</span></p>
                <p className="flex justify-between"><span>Pagado</span><span>{formatBs(account.paid_cents)}</span></p>
              </div>
              <p className="flex items-baseline justify-between">
                <span className="text-lg font-semibold text-ink">Saldo</span>
                <span className="text-2xl font-bold tracking-tight text-brand">{formatBs(account.balance_cents)}</span>
              </p>
            </section>

            <section aria-label="Cómo pagar" className={`${CARD} flex flex-col items-center gap-3 p-4 text-center`}>
              <h3 className="self-start text-[15px] font-semibold text-ink">Cómo pagar</h3>
              {qrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt="QR de cobro del local" className="h-48 w-48 rounded-lg border border-border object-contain" />
              )}
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <Banknote aria-hidden="true" className="size-5 shrink-0" />
                {qrUrl ? "Paga con el QR y muestra el comprobante a tu mesero, o paga en efectivo." : "Paga en efectivo a tu mesero."}
              </p>
            </section>

            <form onSubmit={(e) => void save(e)} className={`${CARD} flex flex-col gap-3 p-4`} aria-label="Datos fiscales">
              <div className="flex items-center gap-2">
                <ReceiptText aria-hidden="true" className="size-5 shrink-0 text-ink-muted" />
                <div className="flex flex-col">
                  <h3 className="text-[15px] font-semibold text-ink">Datos fiscales</h3>
                  <p className="text-[13px] text-ink-muted">Se enviará a caja para tu factura</p>
                </div>
              </div>
              <label className={field}>NIT / CI
                <input required value={nit} onChange={(e) => setNit(e.target.value)} className={input} />
              </label>
              <label className={field}>Razón social
                <input required value={name} onChange={(e) => setName(e.target.value)} className={input} />
              </label>
              <label className={field}>Celular (opcional)
                <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} />
              </label>
              <label className="flex min-h-12 cursor-pointer items-start gap-2 text-[13px] text-ink">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-brand-strong" />
                <span>Acepto que el local guarde mi celular para enviarme el comprobante.</span>
              </label>
              <Button type="submit" variant="outline" disabled={busy}
                className="h-12 rounded-xl border-2 border-brand-strong bg-transparent text-[15px] font-bold text-brand-strong hover:bg-brand/10 hover:text-brand-strong">
                Guardar datos
              </Button>
              {msg && <p role="status" className="text-sm font-semibold text-ink">{msg}</p>}
            </form>

            <Button className="h-[52px] w-full gap-2 rounded-xl text-[15px] font-bold"
              onClick={() => window.open(whatsappUrl(buildShareText(localName, tableNumber, account)), "_blank", "noopener")}>
              <Share2 aria-hidden="true" className="size-5" />Compartir por WhatsApp
            </Button>
          </>
        )}
      </div>
    </Screen>
  );
}
