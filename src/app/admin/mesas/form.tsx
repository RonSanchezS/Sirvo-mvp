"use client";

import { ChevronDown, CircleCheck, CircleOff, Nfc, Printer, RotateCw } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActionForm } from "@/lib/use-action-form";

import { btn, inp, label, pillOff, pillOn, summaryRow } from "../styles";
import {
  bulkCreateAction, createZoneAction, deleteTableAction, deleteZoneAction, renameZoneAction, rotateTokenAction,
  updateTableAction, type MesasState,
} from "./actions";

const init: MesasState = { error: null };
export type Zone = { id: string; name: string };
const danger = `${btn} text-brand-strong`;

function Msg({ state, done }: { state: MesasState; done: boolean }) {
  return <>
    {state.error && <p role="alert" className="mt-2 text-sm text-brand-strong">{state.error}</p>}
    {done && <p role="status" className="mt-2 text-sm text-ink-muted">{state.done}</p>}
  </>;
}

function ZoneSelect({ zones, value }: { zones: Zone[]; value?: string | null }) {
  return <select name="zone" defaultValue={value ?? ""} aria-label="Zona" className={`${inp} min-w-0 flex-1`}>
    <option value="">Sin zona</option>
    {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
  </select>;
}

export function ZoneForm() {
  const f = useActionForm(createZoneAction, init);
  return <form {...f.form} className="mt-3 grid gap-2">
    <Label htmlFor="zone-name" className={label}>Nueva zona</Label>
    <div className="flex gap-2">
      <Input id="zone-name" name="name" required maxLength={80} placeholder="Ej.: Terraza" className={inp} />
      <Button type="submit" variant="outline" disabled={f.pending} className={btn}>Crear zona</Button>
    </div>
    <Msg state={f.state} done={f.done} />
  </form>;
}

export function ZoneRow({ zone }: { zone: Zone }) {
  const [last, setLast] = useState<"r" | "d">("r"); // se muestra el resultado de la última acción, no el primero que haya
  const r = useActionForm(renameZoneAction, init, undefined, () => setLast("r"));
  const d = useActionForm(deleteZoneAction, init, `¿Eliminar la zona ${zone.name}?`, () => setLast("d"));
  const shown = last === "r" ? r : d;
  return <li data-testid={`zone-${zone.name}`}>
    <details className="group rounded-lg open:bg-bg">
      <summary className={`${summaryRow} min-h-12 rounded-lg px-3 hover:bg-bg`}>
        <span className="min-w-0 flex-1 text-sm font-semibold break-words text-ink">{zone.name}</span>
        <ChevronDown aria-hidden className="size-4 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-3 pb-3">
        <form {...r.form} className="flex gap-2"><input type="hidden" name="id" value={zone.id} />
          <Input name="name" defaultValue={zone.name} required maxLength={80} aria-label={`Nombre de la zona ${zone.name}`} className={inp} />
          <Button type="submit" variant="outline" disabled={r.pending} className={btn}>Guardar</Button></form>
        <form {...d.form} className="mt-2">
          <input type="hidden" name="id" value={zone.id} />
          <Button type="submit" variant="outline" disabled={d.pending} className={danger}>Eliminar</Button></form>
        <Msg state={shown.state} done={shown.done} />
      </div>
    </details>
  </li>;
}

export function BulkForm({ zones }: { zones: Zone[] }) {
  const [overwrite, setOverwrite] = useState(false);
  const f = useActionForm(bulkCreateAction, init,
    overwrite ? "Las mesas de ese rango que ya existen pasarán a la zona elegida y quedarán activas. Conservan su QR y su historial. ¿Continuar?" : undefined);
  return <form {...f.form} onReset={() => setOverwrite(false)} className="mt-3 grid gap-3">
    <div className="grid grid-cols-2 gap-2">
      <div className="grid gap-2"><Label htmlFor="from" className={label}>Desde</Label>
        <Input id="from" name="from" type="number" min={1} required className={inp} /></div>
      <div className="grid gap-2"><Label htmlFor="to" className={label}>Hasta</Label>
        <Input id="to" name="to" type="number" min={1} required className={inp} /></div>
    </div>
    {zones.length > 0 && <ZoneSelect zones={zones} />}
    <label className="flex min-h-12 items-center gap-2 text-sm text-ink">
      <input type="checkbox" name="overwrite" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} className="size-4 accent-brand" />
      Sobrescribir las que ya existen</label>
    <Button type="submit" disabled={f.pending} className={btn}>Crear mesas</Button>
    <Msg state={f.state} done={f.done} />
  </form>;
}

export type TableRowData = { id: string; number: number; zoneId: string | null; active: boolean; nfcUrl: string };

export function TableRow({ t, zones }: { t: TableRowData; zones: Zone[] }) {
  const rotateText = (what: string) => `Rotar ${what} de la mesa ${t.number}: el código impreso o grabado actual dejará de funcionar. ¿Continuar?`;
  const [last, setLast] = useState<"u" | "d" | "q" | "n">("u"); // el mensaje es el de la última acción
  const u = useActionForm(updateTableAction, init, undefined, () => setLast("u"));
  const d = useActionForm(deleteTableAction, init, `¿Eliminar la mesa ${t.number}?`, () => setLast("d"));
  const q = useActionForm(rotateTokenAction, init, rotateText("el QR"), () => setLast("q"));
  const n = useActionForm(rotateTokenAction, init, rotateText("el NFC"), () => setLast("n"));
  const shown = { u, d, q, n }[last];
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const copyNfc = () => navigator.clipboard.writeText(t.nfcUrl).then(() => setCopied("ok"), () => setCopied("error"));
  const Status = t.active ? CircleCheck : CircleOff;
  return <li className="border-t border-border first:border-t-0" data-testid={`mesa-${t.number}`}>
    <details className="group">
      <summary className={`${summaryRow} px-4 py-3 hover:bg-bg`}>
        <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-bg text-lg font-bold text-ink">{t.number}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">Mesa {t.number}</span>
          <span className="block text-[13px] text-ink-muted">{zones.find((z) => z.id === t.zoneId)?.name ?? "Sin zona"}</span>
        </span>
        <span className={t.active ? pillOn : pillOff}><Status aria-hidden className="size-3.5" />{t.active ? "Activa" : "Inactiva"}</span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border bg-bg/50 p-4">
        <form {...u.form} className="flex max-w-md flex-wrap items-center gap-3"><input type="hidden" name="id" value={t.id} />
          <ZoneSelect zones={zones} value={t.zoneId} />
          <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" name="active" defaultChecked={t.active} className="size-4 accent-brand" />Activa</label>
          <Button type="submit" variant="outline" disabled={u.pending} className={btn}>Guardar</Button></form>
        <div className="mt-3 flex flex-wrap gap-2">
          {/* Una mesa inactiva no aparece en la hoja de impresión: se explica en vez de abrir una página vacía. */}
          {t.active
            ? <a href={`/admin/mesas/imprimir?mesa=${t.id}`} target="_blank" rel="noreferrer" className={`${btn} inline-flex items-center gap-1.5 border border-border bg-bg text-ink`}><Printer aria-hidden className="size-4" />Imprimir QR</a>
            : <p className="flex min-h-12 items-center text-[13px] text-ink-muted">Activa la mesa para imprimir su QR.</p>}
          <Button type="button" variant="outline" onClick={() => void copyNfc()} className={btn}>{copied === "ok" ? <CircleCheck aria-hidden /> : <Nfc aria-hidden />}{copied === "ok" ? "URL copiada" : "Copiar URL NFC"}</Button>
          <form {...q.form}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="qr" />
            <Button type="submit" variant="outline" disabled={q.pending} className={btn}><RotateCw aria-hidden />Rotar QR</Button></form>
          <form {...n.form}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="nfc" />
            <Button type="submit" variant="outline" disabled={n.pending} className={btn}><RotateCw aria-hidden />Rotar NFC</Button></form>
          <form {...d.form}>
            <input type="hidden" name="id" value={t.id} />
            <Button type="submit" variant="outline" disabled={d.pending} className={danger}>Eliminar</Button></form>
        </div>
        {copied === "error" && <p role="alert" className="mt-2 text-sm text-brand-strong">No se pudo copiar. Copia la URL a mano: <span className="break-all select-all">{t.nfcUrl}</span></p>}
        <Msg state={shown.state} done={shown.done} />
      </div>
    </details>
  </li>;
}
