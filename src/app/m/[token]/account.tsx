"use client";

import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { buildShareText, whatsappUrl, type Account } from "@/lib/account";
import { getErrorMessage } from "@/lib/errors";
import { formatBs } from "@/lib/money";
import { callRpc } from "@/lib/rpc";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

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

  useEffect(() => {
    void callRpc<Account>("get_account", { p_session: sessionId }).then((res) => {
      if (!res.ok || !res.data) return setError(true);
      const f = res.data.fiscal;
      setAccount(res.data);
      if (f) { setNit(f.nit_ci); setName(f.razon_social); setPhone(f.phone ?? ""); setConsent(f.phone_consent); }
    });
  }, [sessionId]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg(null);
    const res = await callRpc("save_fiscal_data", {
      p_session: sessionId, p_nit_ci: nit, p_razon_social: name, p_phone: phone, p_phone_consent: consent,
    });
    setBusy(false);
    if (res.ok && !consent) setPhone("");
    setMsg(res.ok ? "Datos guardados." : getErrorMessage(res.code));
  }

  const qrUrl = account?.qr_path
    ? createBrowserSupabaseClient().storage.from("local-assets").getPublicUrl(account.qr_path).data.publicUrl
    : null;

  return (
    <div role="dialog" aria-modal="true" aria-label="Tu cuenta" className="fixed inset-0 z-20 overflow-y-auto bg-background p-6">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <h2 className="text-xl font-semibold text-ink">Tu cuenta</h2>
        {error && <p role="alert">No pudimos cargar la cuenta. Intenta de nuevo.</p>}
        {!account && !error && <p>Cargando…</p>}
        {account && (
          <>
            <section aria-label="Detalle" className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3">
              {!account.items.length && <p>Aún no hay consumos.</p>}
              <ul className="flex flex-col gap-1">
                {account.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-2">
                    <span>{i.dish_name} · {i.portion_name}</span>
                    <span>{formatBs(i.unit_price_cents)}</span>
                  </li>
                ))}
              </ul>
              <p className="flex justify-between font-semibold"><span>Total</span><span>{formatBs(account.total_cents)}</span></p>
              <p className="flex justify-between"><span>Pagado</span><span>{formatBs(account.paid_cents)}</span></p>
              <p className="flex justify-between font-semibold"><span>Saldo</span><span>{formatBs(account.balance_cents)}</span></p>
            </section>

            <section aria-label="Cómo pagar" className="flex flex-col gap-2">
              <h3 className="font-medium text-ink">Cómo pagar</h3>
              {qrUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qrUrl} alt="QR de cobro del local" className="mx-auto h-48 w-48 object-contain" />
              )}
              <p>Muestra el comprobante a tu mesero.</p>
            </section>

            <form onSubmit={(e) => void save(e)} className="flex flex-col gap-2" aria-label="Datos fiscales">
              <h3 className="font-medium text-ink">Datos fiscales</h3>
              <label className="flex flex-col gap-1">NIT / CI
                <input required value={nit} onChange={(e) => setNit(e.target.value)} className="rounded-card border border-border p-2" />
              </label>
              <label className="flex flex-col gap-1">Razón social
                <input required value={name} onChange={(e) => setName(e.target.value)} className="rounded-card border border-border p-2" />
              </label>
              <label className="flex flex-col gap-1">Celular (opcional)
                <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="rounded-card border border-border p-2" />
              </label>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
                <span>Acepto que el local guarde mi celular para enviarme el comprobante.</span>
              </label>
              <Button type="submit" disabled={busy}>Guardar datos</Button>
              {msg && <p role="status">{msg}</p>}
            </form>

            <Button size="lg" onClick={() => window.open(whatsappUrl(buildShareText(localName, tableNumber, account)), "_blank", "noopener")}>
              Compartir por WhatsApp
            </Button>
          </>
        )}
        <Button size="lg" variant="outline" onClick={onClose}>Cerrar</Button>
      </div>
    </div>
  );
}
