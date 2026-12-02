export function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return url && key ? { url, key } : null;
}

export function requirePublicSupabaseConfig() {
  const config = getPublicSupabaseConfig();

  if (!config) {
    throw new Error("Falta configurar la URL y la clave publicable de Supabase.");
  }

  return config;
}
