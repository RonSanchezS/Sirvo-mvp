import { createBrowserClient } from "@supabase/ssr";

import { requirePublicSupabaseConfig } from "./config";

export function createBrowserSupabaseClient() {
  const { url, key } = requirePublicSupabaseConfig();

  return createBrowserClient(url, key, { global: { fetch: fetchWithLimit } });
}

const LIMIT_MS = 15_000;
/** Con internet colgado `fetch` no termina nunca y la pantalla queda en «Enviando…»: a los 15 s cuenta como falla de red, que ya se reintenta. */
export const fetchWithLimit: typeof fetch = (input, init) => {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new TypeError("Failed to fetch")), LIMIT_MS); });
  return Promise.race([fetch(input, init), limit]).finally(() => clearTimeout(timer));
};

/**
 * sin sesión, PostgREST atiende como `anon`, que no tiene SELECT en pedidos ni salón (42501),
 * y Realtime niega el canal. Las vistas en vivo lo consultan antes de leer para no enviar lecturas que solo pueden fallar.
 */
export async function hasBrowserSession(client: Pick<ReturnType<typeof createBrowserSupabaseClient>, "auth">) {
  const { data } = await client.auth.getSession();
  return !!data.session;
}
