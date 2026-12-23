"use server";

import { redirect } from "next/navigation";

import { dbErrorCode, getErrorMessage } from "@/lib/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TERMS_VERSION } from "@/lib/terms";

export type TermsState = { error: string | null; done?: boolean };

export async function acceptTerms(): Promise<TermsState> {
  const client = await createServerSupabaseClient();
  const { data } = await client.auth.getClaims();
  if (!data?.claims.sub) redirect("/admin/ingresar");
  const accept = () => client.rpc("accept_terms", { p_version: TERMS_VERSION });
  let { error } = await accept();
  // accept_terms es idempotente: un fallo pasajero de red o de sesión recién creada se reintenta sin molestar al dueño.
  if (error && error.code !== "P0001") {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    ({ error } = await accept());
  }
  if (error) {
    console.error("accept_terms", error.code || "sin respuesta");
    return { error: getErrorMessage(dbErrorCode(error)) };
  }
  return { error: null, done: true };
}
