import { createBrowserClient } from "@supabase/ssr";

import { requirePublicSupabaseConfig } from "./config";

export function createBrowserSupabaseClient() {
  const { url, key } = requirePublicSupabaseConfig();

  return createBrowserClient(url, key);
}

/**
 * sin sesión, PostgREST atiende como `anon`, que no tiene SELECT en pedidos ni salón (42501),
 * y Realtime niega el canal. Las vistas en vivo lo consultan antes de leer para no enviar lecturas que solo pueden fallar.
 */
export async function hasBrowserSession(client: Pick<ReturnType<typeof createBrowserSupabaseClient>, "auth">) {
  const { data } = await client.auth.getSession();
  return !!data.session;
}
