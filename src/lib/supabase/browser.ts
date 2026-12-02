import { createBrowserClient } from "@supabase/ssr";

import { requirePublicSupabaseConfig } from "./config";

export function createBrowserSupabaseClient() {
  const { url, key } = requirePublicSupabaseConfig();

  return createBrowserClient(url, key);
}
