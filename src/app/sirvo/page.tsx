import { Suspense } from "react";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireSirvoAdmin } from "@/lib/sirvo/admin";
import { Backoffice, type ClientRow, type Plan } from "./workspace";

async function Data() {
  await requireSirvoAdmin();
  const admin = createAdminSupabaseClient();
  const [subscriptions, locals, organizations, plans] = await Promise.all([
    admin.from("subscriptions").select("id,payer_id,payer_type,plan_id,period,status,trial_ends_at,current_period_end,grace_ends_at,pending_plan_id,founder_eligible,founder_discount_pct,founder_ends_at"),
    admin.from("locals").select("id,org_id,name,slug"),
    admin.from("organizations").select("id,name"),
    admin.from("plans").select("id,name,monthly_price_cents,annual_price_cents").eq("active", true).order("monthly_price_cents"),
  ]);
  if (subscriptions.error || locals.error || organizations.error || plans.error) throw new Error("No se pudo cargar la lista de clientes.");
  const planRows: Plan[] = plans.data ?? [];
  const rows: ClientRow[] = (subscriptions.data ?? []).flatMap((s) => {
    const local = (locals.data ?? []).find((l) => s.payer_type === "local" ? l.id === s.payer_id : l.org_id === s.payer_id);
    const org = (organizations.data ?? []).find((o) => o.id === local?.org_id);
    if (!local || !org) return [];
    return [{ ...s, localName: local.name, organizationName: org.name, slug: local.slug }];
  });
  return <Backoffice clients={rows} plans={planRows} />;
}

export default function SirvoPage() {
  return <Suspense fallback={<p className="p-6">Cargando clientes…</p>}><Data /></Suspense>;
}