import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { requireAcceptedTerms } from "@/lib/auth/terms";
import { createServerSupabaseClient } from "@/lib/supabase/server";

async function Guard() {
  await connection();
  const { data } = await (await createServerSupabaseClient()).auth.getClaims();
  if (!data?.claims.sub) redirect("/admin/ingresar");
  await requireAcceptedTerms(data.claims.sub);
  return null;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <><Suspense><Guard /></Suspense>{children}</>;
}
