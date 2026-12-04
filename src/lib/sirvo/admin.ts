import "server-only";

import { notFound } from "next/navigation";
import { connection } from "next/server";

import { createServerSupabaseClient } from "@/lib/supabase/server";

/** Recheck authorization for every route and mutation, not only the layout. */
export async function requireSirvoAdmin() {
  await connection();
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (error || !userId || data.claims.is_anonymous) notFound();

  const { data: admin, error: lookupError } = await supabase
    .from("sirvo_admins").select("user_id").eq("user_id", userId).maybeSingle();
  if (lookupError || !admin) notFound();
  return supabase;
}
