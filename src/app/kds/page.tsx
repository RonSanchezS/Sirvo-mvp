import { Suspense } from "react";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { KdsBoard } from "./board";

async function Kds() {
  const allowed = ["cocina", "encargado", "dueno"] as const;
  await requireRoles([...allowed]);
  // RLS solo deja ver los roles de los locales donde trabaja el usuario.
  // shortcut: asume un solo local por persona (MVP); con varios locales habría que elegirlo.
  const client = await createServerSupabaseClient();
  const { data } = await client.from("staff_roles").select("local_id").in("role", allowed).limit(1).maybeSingle();
  if (!data) return <p role="alert" className="p-6 text-sm text-brand-strong">No encontramos tu local.</p>;
  return <KdsBoard localId={data.local_id} />;
}

export default function KdsPage() {
  return (
    <main className="flex h-dvh min-w-[1024px] flex-col bg-bg">
      <Suspense>
        <Kds />
      </Suspense>
    </main>
  );
}
