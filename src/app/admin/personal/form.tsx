"use client";

import { CircleCheck, CircleOff, Lock } from "lucide-react";

import { CopyButton } from "@/components/copy-button";
import { useActionForm } from "@/lib/use-action-form";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/staff-management";

import { btn, inp, label, pillOff, pillOn } from "../styles";
import { createStaffAction, deactivateAction, resetPinAction, type StaffState } from "./actions";

const reload = () => window.location.reload(); // la caché del router serviría la lista anterior

const initials = (name: string) => name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

/** Todo lo que la persona necesita para ingresar, listo para enviar por WhatsApp. */
const accessMessage = (code: string, phone: string, pin: string) =>
  `Tu acceso a Sirvo\nIngresa en: ${location.origin}/ingresar\nCódigo del local: ${code}\nCelular: ${phone}\nPIN temporal: ${pin}\nAl ingresar vas a crear tu propio PIN.`;

function TempPin({ pin, name, code, phone }: { pin: string; name?: string; code: string; phone: string }) {
  return <div role="status" className="mt-3 grid gap-2 rounded-lg border border-border bg-bg p-4 text-sm text-ink">
    <p>{name ? `Cuenta creada para ${name}.` : "PIN restablecido."} PIN temporal (se muestra una sola vez):</p>
    <p data-testid="temp-pin" className="font-mono text-2xl font-bold tracking-widest">{pin}</p>
    <p>Código del local: <strong className="font-mono tracking-widest">{code}</strong></p>
    <p>La persona deberá cambiar el PIN al ingresar.</p>
    <CopyButton text={accessMessage(code, phone, pin)} label="Copiar datos de acceso" className={btn} />
    <Button type="button" variant="outline" onClick={reload} className={btn}>Listo</Button>
  </div>;
}

export function CreateStaffForm({ isOwner, code }: { isOwner: boolean; code: string }) {
  // Si el alta falla (p. ej. celular repetido), el nombre y los roles elegidos se conservan.
  const { state, pending, form } = useActionForm<StaffState>(createStaffAction, { error: null });
  if (state.done && state.pin) return <TempPin pin={state.pin} name={state.name} code={code} phone={state.phone ?? ""} />;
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

export function StaffRow({ s, manageable, code }: { s: Row; manageable: boolean; code: string }) {
  const { state: reset, pending: resetting, form: resetForm } = useActionForm<StaffState>(resetPinAction, { error: null },
    `¿Restablecer el PIN de ${s.name}? Su PIN actual dejará de funcionar hasta que use el temporal.`);
  const { state: off, pending: deactivating, form: offForm } = useActionForm<StaffState>(deactivateAction, { error: null },
    s.active ? `¿Desactivar a ${s.name}? No podrá volver a ingresar.` : `¿Bloquear el acceso de ${s.name}?`);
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
    {/* La baja es repetible. El bloqueo se puede reintentar incluso después de recargar. */}
    {manageable && !off.done && <div className="mt-3 flex flex-wrap gap-2 sm:ml-15">
      {s.active && <form {...resetForm}><input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={resetting} className={btn}>Restablecer PIN</Button></form>}
      <form {...offForm}>
        <input type="hidden" name="id" value={s.id} />
        <Button type="submit" variant="outline" disabled={deactivating} className={`${btn} text-brand-strong`}>
          {s.active ? "Desactivar" : "Bloquear acceso"}
        </Button></form>
    </div>}
    {reset.done && reset.pin && <TempPin pin={reset.pin} code={code} phone={s.phone} />}
    {(reset.error || off.error) && <p role="alert" className="mt-2 text-sm text-brand-strong">{reset.error ?? off.error}</p>}
    {off.done && <p role="status" className="mt-2 text-sm text-ink-muted">Persona desactivada.</p>}
  </li>;
}
