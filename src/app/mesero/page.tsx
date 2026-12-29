import { LayoutDashboard, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { OfflineBanner } from "@/components/offline-banner";
import { MotionProvider } from "@/components/motion/provider";
import { requireRoles } from "@/lib/auth/staff";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { Floor } from "./floor";
import { PushReminder } from "./push-reminder";
import { type Recipient, ShiftControl } from "./shift-control";
import { MeseroSkeleton } from "./skeletons";
import { StaffNotifications } from "./staff-notifications";
import { COLUMN, CONTENT, HEADER } from "./styles";

const ICON_LINK = "inline-flex size-12 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-bg hover:text-ink";

async function Mesero() {
  const roles = await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  const client = await createServerSupabaseClient();
  const { data: claims } = await client.auth.getClaims();
  // auth_user_id no se puede leer con el rol authenticated: se busca la propia fila con el cliente admin y el id ya verificado.
  // shortcut: un solo local por persona (MVP, como /kds).
  const { data: staff } = await createAdminSupabaseClient().from("staff").select("id, name, local_id")
    .eq("auth_user_id", claims?.claims.sub ?? "").eq("active", true).order("created_at").limit(1).maybeSingle();
  const shift = staff && await loadShift(client, staff.id, staff.local_id);

  return (
    <>
      {staff && <StaffNotifications staffId={staff.id} />}
      <header className={HEADER}>
        <div className={`${COLUMN} flex min-h-16 flex-wrap items-center gap-x-2 py-2`}>
          {staff && shift && <ShiftControl onShift={shift.onShift} openTables={shift.openTables} name={staff.name}
            recipients={shift.team.filter((s) => s.role !== "dueno")} />}
          <nav aria-label="Cuenta del personal" className="ml-auto flex shrink-0">
            {roles.includes("encargado") && (
              <Link href="/admin" aria-label="Ir al panel" title="Ir al panel" className={ICON_LINK}>
                <LayoutDashboard aria-hidden="true" className="size-5" />
              </Link>
            )}
            <Link href="/mesero/ajustes" aria-label="Ajustes" title="Ajustes" className={`${ICON_LINK} -mr-3`}>
              <Settings aria-hidden="true" className="size-5" />
            </Link>
          </nav>
        </div>
      </header>
      <div className={CONTENT}>
        <PushReminder />
        {staff && (
          <Floor localId={staff.local_id} staffId={staff.id} roles={roles}
            staffNames={Object.fromEntries([staff, ...(shift?.team ?? [])].map((s) => [s.id, s.name]))} />
        )}
      </div>
    </>
  );
}

type Client = Awaited<ReturnType<typeof createServerSupabaseClient>>;

// Turno abierto, mesas abiertas a mi cargo y equipo del salón. close_shift no deja pasar mesas al dueño, pero su nombre se muestra en las que ya tiene.
async function loadShift(client: Client, staffId: string, localId: string) {
  const [mine, open, staff, roles, shifts] = await Promise.all([
    client.from("shifts").select("id").eq("staff_id", staffId).is("ended_at", null).maybeSingle(),
    client.from("table_sessions").select("id", { count: "exact", head: true })
      .eq("assigned_staff_id", staffId).eq("status", "open"),
    client.from("staff").select("id, name").eq("local_id", localId).eq("active", true).neq("id", staffId).order("name"),
    client.from("staff_roles").select("staff_id, role").eq("local_id", localId).in("role", ["mesero", "encargado", "dueno"]),
    client.from("shifts").select("staff_id").eq("local_id", localId).is("ended_at", null),
  ]);
  const onShift = new Set(shifts.data?.map((s) => s.staff_id));
  const team: Recipient[] = (staff.data ?? []).flatMap((s) => {
    const r = roles.data?.filter((x) => x.staff_id === s.id).map((x) => x.role) ?? [];
    const role = ["dueno", "encargado", "mesero"].find((x) => r.includes(x));
    return role ? [{ id: s.id, name: s.name, role, onShift: onShift.has(s.id) }] : [];
  });
  return { onShift: !!mine.data, team, openTables: open.count ?? 0 };
}

export default function MeseroPage() {
  return (
    <MotionProvider>
      <main className="min-h-dvh">
        <div className={`${COLUMN} py-2 empty:hidden`}><OfflineBanner /></div>
        <Suspense fallback={<MeseroSkeleton />}>
          <Mesero />
        </Suspense>
      </main>
    </MotionProvider>
  );
}
