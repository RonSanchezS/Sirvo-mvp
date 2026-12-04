import { Suspense } from "react";
import { connection } from "next/server";

import { requireRoles } from "@/lib/auth/staff";
import { createServerSupabaseClient } from "@/lib/supabase/server";

import { SettingsForm } from "./form";

async function Settings({ saved }: { saved: boolean }) {
  await connection();
  await requireRoles(["dueno", "encargado"], "/admin/ingresar");
  const client = await createServerSupabaseClient();
  const { data: s } = await client.from("local_manager_settings_v")
    .select("staff_code, order_mode, assignment_mode, day_close_time, ready_timeout_min, qr_payment_image_path")
    .limit(1).maybeSingle();
  if (!s) return <p role="alert" className="text-sm text-brand-strong">No encontramos tu local.</p>;
  const qrUrl = s.qr_payment_image_path
    ? client.storage.from("local-assets").getPublicUrl(s.qr_payment_image_path).data.publicUrl : null;
  return <>
    {saved && <p role="status" className="mt-2 text-sm text-ink">Ajustes guardados.</p>}
    <SettingsForm v={{
      staffCode: s.staff_code, orderMode: s.order_mode, assignmentMode: s.assignment_mode,
      dayCloseHour: Number(String(s.day_close_time).slice(0, 2)), readyTimeoutMin: s.ready_timeout_min, qrUrl,
    }} />
  </>;
}

async function Page({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { guardado } = await searchParams;
  return <Settings saved={guardado === "1"} />;
}

export default function SettingsPage(props: { searchParams: Promise<{ guardado?: string }> }) {
  return <main className="mx-auto w-full max-w-lg p-6">
    <h1 className="text-2xl font-semibold text-ink">Ajustes del local</h1>
    <Suspense><Page {...props} /></Suspense>
  </main>;
}
