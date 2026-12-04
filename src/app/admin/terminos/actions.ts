"use server";

import { redirect } from "next/navigation";

import { getErrorMessage } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TERMS_VERSION } from "@/lib/terms";

export type TermsState = { error: string | null; done?: boolean };

export async function acceptTerms(): Promise<TermsState> {
  const client = await createServerSupabaseClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/admin/ingresar");
  const { error } = await client.rpc("accept_terms", { p_version: TERMS_VERSION });
  if (error) return { error: getErrorMessage(error.code === "P0001" ? error.message : "") };
  return { error: null, done: true };
}
