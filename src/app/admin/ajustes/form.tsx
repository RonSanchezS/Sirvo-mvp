"use client";

import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPosition } from "@/lib/geo";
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
  shiftMaxHours: number | null;
  qrUrl: string | null;
  location: string;
};

export function SettingsForm({ v }: { v: SettingsValues }) {
  const { state, pending, form } = useActionForm<SettingsState>(saveLocalSettings, { error: null });
  const [location, setLocation] = useState(v.location);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<{ error: boolean; text: string } | null>(null);
  // Navegación completa: la caché del router del cliente serviría los valores anteriores.
  useEffect(() => { if (state.done) window.location.replace("/admin/ajustes?guardado=1"); }, [state.done]);
  async function locate() {
    setLocating(true);
    const result = await getPosition();
    setLocating(false);
    if (!result.ok) return setLocationNote({ error: true, text: result.error });
    const { lat, lng, accuracy } = result.value;
    // Una computadora suele ubicarse por internet, con kilómetros de error: guardarla mandaría lejos a todos.
    if (accuracy > 100) return setLocationNote({ error: true, text: `La ubicación tiene ${Math.round(accuracy)} m de error. Hazlo desde un celular dentro del local o pega las coordenadas de Google Maps.` });
    setLocation(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    setLocationNote({ error: false, text: "Ubicación lista. Toca «Guardar ajustes»." });
  }
  return <form {...form} className="mt-6 grid max-w-3xl gap-6">
    <section className={`${card} p-4`}>
      <h2 className="text-lg font-semibold text-ink">Acceso del personal</h2>
      <p className="mt-1 text-[13px] text-ink-muted">Tu equipo escribe este código la primera vez que ingresa desde un dispositivo.</p>
      <div className="mt-4 grid gap-2">
        <Label htmlFor="staff_code" className={label}>Código del local</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="staff_code" value={v.staffCode} readOnly className={`${inp} max-w-60 flex-1 bg-bg font-mono text-base font-bold tracking-widest`} />
          <CopyButton text={v.staffCode} label="Copiar código" className={btn} />
        </div>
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
        <div className="grid gap-2 self-start"><Label htmlFor="shift_max_hours" className={label}>Duración máxima del turno (horas, 1-24)</Label>
          <Input id="shift_max_hours" name="shift_max_hours" type="number" min={1} max={24} step={1} defaultValue={v.shiftMaxHours ?? ""} placeholder="Sin límite" aria-describedby="shift_hint" className={inp} />
          <p id="shift_hint" className="text-[13px] text-ink-muted">Si alguien olvida cerrar su turno, se cierra solo al llegar a este límite y sus mesas pasan a un encargado o a otro mesero en turno. Pon un poco más que tu turno más largo.</p></div>
      </div>
    </section>
    <section id="ubicacion" className={`${card} scroll-mt-22 p-4`}>
      <h2 className="text-lg font-semibold text-ink">Ubicación del local</h2>
      <p className="mt-1 text-[13px] text-ink-muted">Evita pedidos falsos de quien tiene una foto del QR. Si el comensal comparte su ubicación y está en el local, su pedido entra directo a cocina; si no, el mesero lo confirma. No funciona con el modo «Con aprobación del mesero», que confirma todo.</p>
      <div className="mt-4 grid gap-2"><Label htmlFor="location" className={label}>Latitud y longitud (vacío = sin ubicación)</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="location" name="location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="-17.78330, -63.18210" className={`${inp} max-w-80 min-w-52 flex-1`} />
          <Button type="button" variant="outline" disabled={locating} onClick={() => void locate()} className={btn}><MapPin aria-hidden />{locating ? "Buscando…" : "Usar mi ubicación actual"}</Button>
        </div>
        {locationNote && <p role={locationNote.error ? "alert" : "status"} className={`text-sm ${locationNote.error ? "text-brand-strong" : "text-ink-muted"}`}>{locationNote.text}</p>}
        <p className="text-[13px] text-ink-muted">Hazlo dentro del local, con un celular. También puedes copiarla de Google Maps: mantén presionado el lugar y copia los números.</p>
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
