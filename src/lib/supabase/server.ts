import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";

import { requirePublicSupabaseConfig } from "./config";

export async function createServerSupabaseClient() {
  const { url, key } = requirePublicSupabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot write cookies. The Proxy refreshes the session.
        }
      },
    },
  });
}

/**
 * Cliente de servidor con la clave secreta para iniciar sesión de personal y dueño (D5).
 * Reenvía la IP del celular a Auth con `sb-forwarded-for` para que el límite de Auth sea por persona.
 */
export async function createSignInSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Falta configurar el cliente administrativo de Supabase.");

  const cookieStore = await cookies();
  const forwardedFor = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();

  return createServerClient(url, secret, {
    global: { headers: forwardedFor ? { "sb-forwarded-for": forwardedFor } : {} },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          cookieStore.set(name, value, options);
        }
      },
    },
  });
}
