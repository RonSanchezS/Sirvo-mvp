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

async function Mesero() {
  const roles = await requireRoles(["mesero", "cajero", "encargado", "dueno"]);
  const client = await createServerSupabaseClient();
  const { data: claims } = await client.auth.getClaims();
  // auth_user_id no se puede leer con el rol authenticated: se busca la propia fila con el cliente admin y el id ya verificado.
  // shortcut: un solo local por persona (MVP, como /kds).
  const { data: staff } = await createAdminSupabaseClient().from("staff").select("id, local_id")
    .eq("auth_user_id", claims?.claims.sub ?? "").eq("active", true).order("created_at").limit(1).maybeSingle();
  const shift = staff && await loadShift(client, staff.id, staff.local_id);

  return (
    <>
      {staff && <StaffNotifications staffId={staff.id} />}
      <PushReminder />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">Mesero</h1>
        {shift && <ShiftControl {...shift} />}
      </header>
      <nav className="flex flex-wrap gap-4">
        <Link href="/mesero/ajustes" className="inline-flex min-h-12 items-center text-base font-semibold text-brand-strong underline">
          Ajustes
        </Link>
        {roles.includes("encargado") && (
          <Link href="/admin" className="inline-flex min-h-12 items-center text-base font-semibold text-brand-strong underline">
            Ir al panel
          </Link>
        )}
      </nav>
      {staff && <Floor localId={staff.local_id} staffId={staff.id} roles={roles} />}
    </>
  );
}

type Client = Awaited<ReturnType<typeof createServerSupabaseClient>>;

// Turno abierto, mesas abiertas a mi cargo y quién puede recibirlas (mismos roles que valida close_shift).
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
  const recipients: Recipient[] = (staff.data ?? []).flatMap((s) => {
    const r = roles.data?.filter((x) => x.staff_id === s.id).map((x) => x.role) ?? [];
    const role = ["encargado", "dueno", "mesero"].find((x) => r.includes(x));
    return role ? [{ id: s.id, name: s.name, role, onShift: onShift.has(s.id) }] : [];
  });
  return { onShift: !!mine.data, recipients, openTables: open.count ?? 0 };
}

export default function MeseroPage() {
  return (
    <MotionProvider>
      <main className="flex flex-col gap-4 p-6">
        <OfflineBanner />
        <Suspense fallback={<MeseroSkeleton />}>
          <Mesero />
        </Suspense>
      </main>
    </MotionProvider>
  );
}
