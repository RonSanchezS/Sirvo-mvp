"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/staff-management";

import { createStaffAction, deactivateAction, resetPinAction, type StaffState } from "./actions";

const reload = () => window.location.reload(); // la caché del router serviría la lista anterior

function TempPin({ pin, name }: { pin: string; name?: string }) {
  return <div role="status" className="mt-3 grid gap-2 rounded-lg border p-3 text-sm">
    <p>{name ? `Cuenta creada para ${name}.` : "PIN restablecido."} PIN temporal (se muestra una sola vez):</p>
    <p data-testid="temp-pin" className="font-mono text-xl">{pin}</p>
    <p>La persona deberá cambiarlo al ingresar.</p>
    <Button type="button" variant="outline" onClick={reload}>Listo</Button>
  </div>;
}

export function CreateStaffForm({ isOwner }: { isOwner: boolean }) {
  const [state, action, pending] = useActionState<StaffState, FormData>(createStaffAction, { error: null });
  if (state.done && state.pin) return <TempPin pin={state.pin} name={state.name} />;
  return <form action={action} className="mt-6 grid gap-4">
    <h2 className="text-lg font-medium">Agregar personal</h2>
    <div className="grid gap-2"><Label htmlFor="name">Nombre</Label>
      <Input id="name" name="name" required maxLength={120} className="min-h-12" /></div>
    <div className="grid gap-2"><Label htmlFor="phone">Celular</Label>
      <Input id="phone" name="phone" inputMode="numeric" pattern="\d{8}" maxLength={8} required className="min-h-12" /></div>
    <fieldset className="grid gap-2"><legend className="text-sm font-medium">Roles</legend>
      {ASSIGNABLE_ROLES.filter((r) => isOwner || r !== "encargado").map((r) =>
        <label key={r} className="flex min-h-12 items-center gap-2"><input type="checkbox" name="roles" value={r} />{ROLE_LABELS[r]}</label>)}
    </fieldset>
    {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending} className="min-h-12">Crear personal</Button>
  </form>;
}

type Row = { id: string; name: string; phone: string; active: boolean; locked: boolean; roles: string[] };

export function StaffRow({ s, manageable }: { s: Row; manageable: boolean }) {
  const [reset, resetAction, resetting] = useActionState<StaffState, FormData>(resetPinAction, { error: null });
  const [off, offAction, deactivating] = useActionState<StaffState, FormData>(deactivateAction, { error: null });
  const status = !s.active ? "Inactivo" : s.locked ? "Bloqueado" : "Activo";
  return <li className="rounded-lg border p-3" data-testid={`staff-${s.phone}`}>
    <p className="font-medium">{s.name} <span className="font-normal text-sm">· {s.phone}</span></p>
    <p className="text-sm">{s.roles.map((r) => ROLE_LABELS[r]).join(", ")} · <span data-testid="status">{status}</span></p>
    {manageable && s.active && <div className="mt-2 flex gap-2">
      <form action={resetAction}><input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={resetting}>Restablecer PIN</Button></form>
      <form action={offAction} onSubmit={(e) => { if (!confirm(`¿Desactivar a ${s.name}?`)) e.preventDefault(); }}>
        <input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={deactivating}>Desactivar</Button></form>
    </div>}
    {reset.done && reset.pin && <TempPin pin={reset.pin} />}
    {(reset.error || off.error) && <p role="alert" className="mt-2 text-sm text-brand-strong">{reset.error ?? off.error}</p>}
    {off.done && <p role="status" className="mt-2 text-sm">Persona desactivada.</p>}
  </li>;
}
