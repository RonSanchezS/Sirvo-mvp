"use client";

import { CircleCheck, CircleOff, Lock } from "lucide-react";
import { useActionState } from "react";

import { useActionForm } from "@/lib/use-action-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/staff-management";

import { btn, inp, label, pillOff, pillOn } from "../styles";
import { createStaffAction, deactivateAction, resetPinAction, type StaffState } from "./actions";

const reload = () => window.location.reload(); // la caché del router serviría la lista anterior

const initials = (name: string) => name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function TempPin({ pin, name }: { pin: string; name?: string }) {
  return <div role="status" className="mt-3 grid gap-2 rounded-lg border border-border bg-bg p-4 text-sm text-ink">
    <p>{name ? `Cuenta creada para ${name}.` : "PIN restablecido."} PIN temporal (se muestra una sola vez):</p>
    <p data-testid="temp-pin" className="font-mono text-2xl font-bold tracking-widest">{pin}</p>
    <p>La persona deberá cambiarlo al ingresar.</p>
    <Button type="button" variant="outline" onClick={reload} className={btn}>Listo</Button>
  </div>;
}

export function CreateStaffForm({ isOwner }: { isOwner: boolean }) {
  // Si el alta falla (p. ej. celular repetido), el nombre y los roles elegidos se conservan.
  const { state, pending, form } = useActionForm<StaffState>(createStaffAction, { error: null });
  if (state.done && state.pin) return <TempPin pin={state.pin} name={state.name} />;
  return <form {...form} className="mt-3 grid gap-4">
    <div className="grid gap-2"><Label htmlFor="name" className={label}>Nombre</Label>
      <Input id="name" name="name" required maxLength={120} className={inp} /></div>
    <div className="grid gap-2"><Label htmlFor="phone" className={label}>Celular</Label>
      <Input id="phone" name="phone" inputMode="numeric" pattern="\d{8}" maxLength={8} required className={inp} /></div>
    <fieldset><legend className={label}>Roles</legend>
      {ASSIGNABLE_ROLES.filter((r) => isOwner || r !== "encargado").map((r) =>
        <label key={r} className="flex min-h-12 items-center gap-2 text-sm text-ink"><input type="checkbox" name="roles" value={r} className="size-4 accent-brand" />{ROLE_LABELS[r]}</label>)}
    </fieldset>
    {state.error && <p role="alert" className="text-sm text-brand-strong">{state.error}</p>}
    <Button type="submit" disabled={pending} className={btn}>Crear personal</Button>
  </form>;
}

type Row = { id: string; name: string; phone: string; active: boolean; locked: boolean; roles: string[] };

export function StaffRow({ s, manageable }: { s: Row; manageable: boolean }) {
  const { state: reset, pending: resetting, form: resetForm } = useActionForm<StaffState>(resetPinAction, { error: null },
    `¿Restablecer el PIN de ${s.name}? Su PIN actual dejará de funcionar hasta que use el temporal.`);
  const [off, offAction, deactivating] = useActionState<StaffState, FormData>(deactivateAction, { error: null });
  const status = !s.active ? "Inactivo" : s.locked ? "Bloqueado" : "Activo";
  const Status = !s.active ? CircleOff : s.locked ? Lock : CircleCheck;
  return <li className="border-t border-border px-4 py-3 first:border-t-0" data-testid={`staff-${s.phone}`}>
    <div className="flex items-center gap-3">
      <span aria-hidden className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-bg text-[13px] font-semibold text-ink">{initials(s.name)}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold break-words text-ink">{s.name}</p>
        <p className="text-[13px] text-ink-muted">{s.roles.map((r) => ROLE_LABELS[r]).join(", ")} · {s.phone}</p>
      </div>
      <span className={s.active && !s.locked ? pillOn : pillOff}><Status aria-hidden className="size-3.5" /><span data-testid="status">{status}</span></span>
    </div>
    {manageable && s.active && <div className="mt-3 flex flex-wrap gap-2 sm:ml-15">
      <form {...resetForm}><input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={resetting} className={btn}>Restablecer PIN</Button></form>
      <form action={offAction} onSubmit={(e) => { if (!confirm(`¿Desactivar a ${s.name}?`)) e.preventDefault(); }}>
        <input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={deactivating} className={`${btn} text-brand-strong`}>Desactivar</Button></form>
    </div>}
    {reset.done && reset.pin && <TempPin pin={reset.pin} />}
    {(reset.error || off.error) && <p role="alert" className="mt-2 text-sm text-brand-strong">{reset.error ?? off.error}</p>}
    {off.done && <p role="status" className="mt-2 text-sm text-ink-muted">Persona desactivada.</p>}
  </li>;
}
