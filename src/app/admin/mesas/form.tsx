"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  bulkCreateAction, createZoneAction, deleteTableAction, deleteZoneAction, renameZoneAction, rotateTokenAction,
  updateTableAction, type MesasState,
} from "./actions";

const init: MesasState = { error: null };
export type Zone = { id: string; name: string };
const sel = "min-h-12 rounded-md border bg-transparent px-2";

function Msg({ s }: { s: MesasState }) {
  return <>
    {s.error && <p role="alert" className="mt-2 text-sm text-brand-strong">{s.error}</p>}
    {s.done && <p role="status" className="mt-2 text-sm">{s.done}</p>}
  </>;
}

function ZoneSelect({ zones, value }: { zones: Zone[]; value?: string | null }) {
  return <select name="zone" defaultValue={value ?? ""} aria-label="Zona" className={sel}>
    <option value="">Sin zona</option>
    {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
  </select>;
}

export function ZoneForm() {
  const [s, action, pending] = useActionState(createZoneAction, init);
  return <form action={action} className="mt-4">
    <div className="flex items-end gap-2">
      <div className="grid flex-1 gap-2"><Label htmlFor="zone-name">Nueva zona</Label>
        <Input id="zone-name" name="name" required maxLength={80} className="min-h-12" /></div>
      <Button type="submit" disabled={pending} className="min-h-12">Crear zona</Button>
    </div>
    <Msg s={s} />
  </form>;
}

export function ZoneRow({ zone }: { zone: Zone }) {
  const [r, rename, renaming] = useActionState(renameZoneAction, init);
  const [d, del, deleting] = useActionState(deleteZoneAction, init);
  return <li className="rounded-lg border p-3" data-testid={`zone-${zone.name}`}>
    <form action={rename} className="flex gap-2"><input type="hidden" name="id" value={zone.id} />
      <Input name="name" defaultValue={zone.name} required maxLength={80} aria-label={`Nombre de la zona ${zone.name}`} />
      <Button type="submit" variant="outline" disabled={renaming}>Guardar</Button></form>
    <form action={del} className="mt-2" onSubmit={(e) => { if (!confirm(`¿Eliminar la zona ${zone.name}?`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={zone.id} />
      <Button type="submit" variant="outline" disabled={deleting}>Eliminar</Button></form>
    <Msg s={r.error || r.done ? r : d} />
  </li>;
}

export function BulkForm({ zones }: { zones: Zone[] }) {
  const [s, action, pending] = useActionState(bulkCreateAction, init);
  return <form action={action} className="mt-4 grid gap-3">
    <div className="flex items-end gap-2">
      <div className="grid gap-2"><Label htmlFor="from">Desde</Label>
        <Input id="from" name="from" type="number" min={1} required className="min-h-12 w-24" /></div>
      <div className="grid gap-2"><Label htmlFor="to">Hasta</Label>
        <Input id="to" name="to" type="number" min={1} required className="min-h-12 w-24" /></div>
      <ZoneSelect zones={zones} />
    </div>
    <Button type="submit" disabled={pending} className="min-h-12">Crear mesas</Button>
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
  return <li className="rounded-lg border p-3" data-testid={`mesa-${t.number}`}>
    <p className="font-medium">Mesa {t.number}</p>
    <form action={update} className="mt-2 flex flex-wrap items-center gap-2"><input type="hidden" name="id" value={t.id} />
      <ZoneSelect zones={zones} value={t.zoneId} />
      <label className="flex min-h-12 items-center gap-2"><input type="checkbox" name="active" defaultChecked={t.active} />Activa</label>
      <Button type="submit" variant="outline" disabled={updating}>Guardar</Button></form>
    <div className="mt-2 flex flex-wrap gap-2">
      <a href={`/admin/mesas/imprimir?mesa=${t.id}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center rounded-md border px-3 text-sm">Imprimir QR</a>
      <Button type="button" variant="outline" onClick={() => navigator.clipboard.writeText(t.nfcUrl)}>Copiar URL NFC</Button>
      <form action={rotateQr} onSubmit={confirmRotate("el QR")}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="qr" />
        <Button type="submit" variant="outline" disabled={rotatingQr}>Rotar QR</Button></form>
      <form action={rotateNfc} onSubmit={confirmRotate("el NFC")}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="kind" value="nfc" />
        <Button type="submit" variant="outline" disabled={rotatingNfc}>Rotar NFC</Button></form>
      <form action={del} onSubmit={(e) => { if (!confirm(`¿Eliminar la mesa ${t.number}?`)) e.preventDefault(); }}>
        <input type="hidden" name="id" value={t.id} />
        <Button type="submit" variant="outline" disabled={deleting}>Eliminar</Button></form>
    </div>
    <Msg s={last} />
  </li>;
}
