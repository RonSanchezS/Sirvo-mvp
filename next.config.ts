import type { NextConfig } from "next";

// Supabase (REST, Storage y Realtime) es el único origen externo que la app pide desde el navegador.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
const realtime = supabase.replace(/^http/, "ws");
// shortcut: 'unsafe-inline' en script-src porque el nonce exige render dinámico y rompe el prerender parcial
// (cacheComponents); revisar si se adopta SRI (experimental.sri) o se renuncia al prerender.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabase}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${realtime}`,
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // /admin/terminos lee los textos legales con fs; se incluyen explícitamente en la función.
  outputFileTracingIncludes: { "/admin/terminos": ["./src/content/legal/**"] },
  partialPrefetching: true,
  // Ningún sitio puede enmarcar la app (clickjacking en /admin y /sirvo). Ver «Headers de seguridad» en docs/decisiones-tecnicas.md.
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
