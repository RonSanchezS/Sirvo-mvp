"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QR_MIME_TYPES } from "@/lib/local-settings";
import { useActionForm } from "@/lib/use-action-form";

import { btn, card, file, inp, label } from "../styles";
import { saveLocalSettings, type SettingsState } from "./actions";

export type SettingsValues = {
  staffCode: string;
  orderMode: string;
  assignmentMode: string;
  dayCloseHour: number;
  readyTimeoutMin: number;
  qrUrl: string | null;
};

export function SettingsForm({ v }: { v: SettingsValues }) {
  const { state, pending, form } = useActionForm<SettingsState>(saveLocalSettings, { error: null });
  const [copied, setCopied] = useState<boolean | null>(null); // null: sin copiar; false: el navegador no dejó copiar
  // Navegación completa: la caché del router del cliente serviría los valores anteriores.
  useEffect(() => { if (state.done) window.location.replace("/admin/ajustes?guardado=1"); }, [state.done]);
  const copy = () => navigator.clipboard.writeText(v.staffCode).then(() => setCopied(true), () => setCopied(false));
  return <form {...form} className="mt-6 grid max-w-3xl gap-6">
    <section className={`${card} p-4`}>
      <h2 className="text-lg font-semibold text-ink">Acceso del personal</h2>
      <p className="mt-1 text-[13px] text-ink-muted">Tu equipo escribe este código la primera vez que ingresa desde un dispositivo.</p>
      <div className="mt-4 grid gap-2">
        <Label htmlFor="staff_code" className={label}>Código del local</Label>
        <div className="flex gap-2">
          <Input id="staff_code" value={v.staffCode} readOnly className={`${inp} bg-bg font-mono text-base font-bold tracking-widest sm:max-w-60`} />
          <Button type="button" variant="outline" onClick={() => void copy()} className={btn}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Copiado" : "Copiar código"}</Button>
        </div>
        {copied === false && <p role="alert" className="text-sm text-brand-strong">No se pudo copiar. Selecciona el código y cópialo a mano.</p>}
      </div>
    </section>
    <section className={`${card} p-4`}>
      <h2 className="text-lg font-semibold text-ink">Pedidos y mesas</h2>
      <div className="mt-4 grid items-end gap-4 sm:grid-cols-2">
        <div className="grid gap-2"><Label htmlFor="order_mode" className={label}>Modo de pedido</Label>
          <select id="order_mode" name="order_mode" defaultValue={v.orderMode} className={inp}>
            <option value="directo">Directo</option><option value="aprobacion">Con aprobación del mesero</option></select>
          <p className="text-[13px] text-ink-muted">Directo: el pedido del QR va a cocina al enviarlo. Con aprobación: el mesero lo confirma antes.</p></div>
        <div className="grid gap-2"><Label htmlFor="assignment_mode" className={label}>Asignación de mesas</Label>
          <select id="assignment_mode" name="assignment_mode" defaultValue={v.assignmentMode} className={inp}>
            <option value="automatica">Automática</option><option value="zonas">Por zonas</option></select>
          <p className="text-[13px] text-ink-muted">Automática: la mesa va al mesero en turno con menos mesas. Por zonas: al mesero de la zona de la mesa.</p></div>
        <div className="grid gap-2"><Label htmlFor="day_close_hour" className={label}>Hora de cierre del día operativo (0-23)</Label>
          <Input id="day_close_hour" name="day_close_hour" type="number" min={0} max={23} step={1} defaultValue={v.dayCloseHour} required className={inp} /></div>
        <div className="grid gap-2"><Label htmlFor="ready_timeout_min" className={label}>Espera de pedido listo (minutos, 1-60)</Label>
          <Input id="ready_timeout_min" name="ready_timeout_min" type="number" min={1} max={60} step={1} defaultValue={v.readyTimeoutMin} required className={inp} /></div>
      </div>
    </section>
    <section className={`${card} p-4`}>
      <h2 className="text-lg font-semibold text-ink">Cobro con QR</h2>
      <div className="mt-4 grid gap-2"><Label htmlFor="qr" className={label}>Imagen del QR de cobro</Label>
        {/* eslint-disable-next-line @next/next/no-img-element -- URL pública de Storage, sin dominio configurado para next/image */}
        {v.qrUrl && <img src={v.qrUrl} alt="QR de cobro actual" className="size-40 rounded-lg border border-border object-contain" />}
        <input id="qr" name="qr" type="file" accept={QR_MIME_TYPES.join(",")} className={file} /></div>
    </section>
    {state.error && <p role="alert" className="text-sm font-semibold text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending || state.done} className={`${btn} sm:justify-self-end sm:px-8`}>Guardar ajustes</Button>
  </form>;
}
