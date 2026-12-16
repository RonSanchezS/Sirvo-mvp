"use client";

import { ChevronDown, CircleCheck, CircleOff, Nfc, Printer, RotateCw } from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { btn, inp, label, pillOff, pillOn, summaryRow } from "../styles";
import {
  bulkCreateAction, createZoneAction, deleteTableAction, deleteZoneAction, renameZoneAction, rotateTokenAction,
  updateTableAction, type MesasState,
} from "./actions";

const init: MesasState = { error: null };
export type Zone = { id: string; name: string };
const danger = `${btn} text-brand-strong`;

function Msg({ s }: { s: MesasState }) {
  return <>
    {s.error && <p role="alert" className="mt-2 text-sm text-brand-strong">{s.error}</p>}
    {s.done && <p role="status" className="mt-2 text-sm text-ink-muted">{s.done}</p>}
  </>;
}

function ZoneSelect({ zones, value }: { zones: Zone[]; value?: string | null }) {
  return <select name="zone" defaultValue={value ?? ""} aria-label="Zona" className={`${inp} min-w-0 flex-1`}>
    <option value="">Sin zona</option>
    {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
  </select>;
}

export function ZoneForm() {
  const [s, action, pending] = useActionState(createZoneAction, init);
  return <form action={action} className="mt-3 grid gap-2">
    <Label htmlFor="zone-name" className={label}>Nueva zona</Label>
    <div className="flex gap-2">
      <Input id="zone-name" name="name" required maxLength={80} className={inp} />
      <Button type="submit" variant="outline" disabled={pending} className={btn}>Crear zona</Button>
    </div>
    <Msg s={s} />
  </form>;
}

export function ZoneRow({ zone }: { zone: Zone }) {
  const [r, rename, renaming] = useActionState(renameZoneAction, init);
  const [d, del, deleting] = useActionState(deleteZoneAction, init);
  return <li data-testid={`zone-${zone.name}`}>
    <details className="group rounded-lg open:bg-bg">
      <summary className={`${summaryRow} min-h-12 rounded-lg px-3 hover:bg-bg`}>
        <span className="min-w-0 flex-1 text-sm font-semibold break-words text-ink">{zone.name}</span>
        <ChevronDown aria-hidden className="size-4 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-3 pb-3">
        <form action={rename} className="flex gap-2"><input type="hidden" name="id" value={zone.id} />
          <Input name="name" defaultValue={zone.name} required maxLength={80} aria-label={`Nombre de la zona ${zone.name}`} className={inp} />
          <Button type="submit" variant="outline" disabled={renaming} className={btn}>Guardar</Button></form>
        <form action={del} className="mt-2" onSubmit={(e) => { if (!confirm(`¿Eliminar la zona ${zone.name}?`)) e.preventDefault(); }}>
          <input type="hidden" name="id" value={zone.id} />
          <Button type="submit" variant="outline" disabled={deleting} className={danger}>Eliminar</Button></form>
        <Msg s={r.error || r.done ? r : d} />
      </div>
    </details>
  </li>;
}

export function BulkForm({ zones }: { zones: Zone[] }) {
  const [s, action, pending] = useActionState(bulkCreateAction, init);
  return <form action={action} className="mt-3 grid gap-3">
    <div className="grid grid-cols-2 gap-2">
      <div className="grid gap-2"><Label htmlFor="from" className={label}>Desde</Label>
        <Input id="from" name="from" type="number" min={1} required className={inp} /></div>
      <div className="grid gap-2"><Label htmlFor="to" className={label}>Hasta</Label>
        <Input id="to" name="to" type="number" min={1} required className={inp} /></div>
    </div>
    <ZoneSelect zones={zones} />
    <Button type="submit" disabled={pending} className={btn}>Crear mesas</Button>
    <Msg s={s} />
  </form>;
}

export type TableRowData = { id: string; number: number; zoneId: string | null; active: boolean; nfcUrl: string };

export function TableRow({ t, zones }: { t: TableRowData; zones: Zone[] }) {
  const [u, update, updating] = useActionState(updateTableAction, init);
  const [d, del, deleting] = useActionState(deleteTableAction, init);
  const [q, rotateQr, rotatingQr] = useActionState(rotateTokenAction, init);
  const [n, rotateNfc, rotatingNfc] = useActionState(rotateTokenAction, init);
  const confirmRotate = (what: string) => (e: React.FormEvent) => {
    if (!confirm(`Rotar ${what} de la mesa ${t.number}: el código impreso o grabado actual dejará de funcionar. ¿Continuar?`)) e.preventDefault();
  };
  const last = [u, d, q, n].find((x) => x.error || x.done) ?? init;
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
        <form action={update} className="flex max-w-md flex-wrap items-center gap-3"><input type="hidden" name="id" value={t.id} />
          <ZoneSelect zones={zones} value={t.zoneId} />
          <label className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" name="active" defaultChecked={t.active} className="size-4 accent-brand" />Activa</label>
          <Button type="submit" variant="outline" disabled={updating} className={btn}>Guardar</Button></form>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`/admin/mesas/imprimir?mesa=${t.id}`} target="_blank" rel="noreferrer" className={`${btn} inline-flex items-center gap-1.5 border border-border bg-bg text-ink`}><Printer aria-hidden className="size-4" />Imprimir QR</a>
          <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(t.nfcUrl)} className={btn}><Nfc aria-hidden />Copiar URL NFC</Button>
          <form action={rotateQr} onSubmit={confirmRotate("el QR")}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="qr" />
            <Button type="submit" variant="outline" disabled={rotatingQr} className={btn}><RotateCw aria-hidden />Rotar QR</Button></form>
          <form action={rotateNfc} onSubmit={confirmRotate("el NFC")}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="nfc" />
            <Button type="submit" variant="outline" disabled={rotatingNfc} className={btn}><RotateCw aria-hidden />Rotar NFC</Button></form>
          <form action={del} onSubmit={(e) => { if (!confirm(`¿Eliminar la mesa ${t.number}?`)) e.preventDefault(); }}>
            <input type="hidden" name="id" value={t.id} />
            <Button type="submit" variant="outline" disabled={deleting} className={danger}>Eliminar</Button></form>
        </div>
        <Msg s={last} />
      </div>
    </details>
  </li>;
}
