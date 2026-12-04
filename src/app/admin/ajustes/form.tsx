"use client";

import { useActionState, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { QR_MIME_TYPES } from "@/lib/local-settings";

import { saveLocalSettings, type SettingsState } from "./actions";

export type SettingsValues = {
  staffCode: string;
  orderMode: string;
  assignmentMode: string;
  dayCloseHour: number;
  readyTimeoutMin: number;
  qrUrl: string | null;
};

const selectClass = "min-h-12 rounded-lg border bg-white px-3 text-ink";

export function SettingsForm({ v }: { v: SettingsValues }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveLocalSettings, { error: null });
  const [copied, setCopied] = useState(false);
  // Navegación completa: la caché del router del cliente serviría los valores anteriores.
  useEffect(() => { if (state.done) window.location.replace("/admin/ajustes?guardado=1"); }, [state.done]);
  const copy = async () => { await navigator.clipboard.writeText(v.staffCode); setCopied(true); };
  return <form action={action} className="mt-6 grid gap-4">
    <div className="grid gap-2">
      <Label htmlFor="staff_code">Código del local</Label>
      <div className="flex gap-2">
        <Input id="staff_code" value={v.staffCode} readOnly className="min-h-12 font-mono" />
        <Button type="button" variant="outline" onClick={copy} className="min-h-12">{copied ? "Copiado" : "Copiar código"}</Button>
      </div>
    </div>
    <div className="grid gap-2"><Label htmlFor="order_mode">Modo de pedido</Label>
      <select id="order_mode" name="order_mode" defaultValue={v.orderMode} className={selectClass}>
        <option value="directo">Directo</option><option value="aprobacion">Con aprobación del mesero</option></select></div>
    <div className="grid gap-2"><Label htmlFor="assignment_mode">Asignación de mesas</Label>
      <select id="assignment_mode" name="assignment_mode" defaultValue={v.assignmentMode} className={selectClass}>
        <option value="automatica">Automática</option><option value="zonas">Por zonas</option></select></div>
    <div className="grid gap-2"><Label htmlFor="day_close_hour">Hora de cierre del día operativo (0-23)</Label>
      <Input id="day_close_hour" name="day_close_hour" type="number" min={0} max={23} step={1} defaultValue={v.dayCloseHour} required className="min-h-12" /></div>
    <div className="grid gap-2"><Label htmlFor="ready_timeout_min">Espera de pedido listo (minutos, 1-60)</Label>
      <Input id="ready_timeout_min" name="ready_timeout_min" type="number" min={1} max={60} step={1} defaultValue={v.readyTimeoutMin} required className="min-h-12" /></div>
    <div className="grid gap-2"><Label htmlFor="qr">Imagen del QR de cobro</Label>
      {/* eslint-disable-next-line @next/next/no-img-element -- URL pública de Storage, sin dominio configurado para next/image */}
      {v.qrUrl && <img src={v.qrUrl} alt="QR de cobro actual" className="h-40 w-40 rounded-lg border object-contain" />}
      <Input id="qr" name="qr" type="file" accept={QR_MIME_TYPES.join(",")} className="min-h-12" /></div>
    {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending || state.done} className="min-h-12">Guardar ajustes</Button>
  </form>;
}
