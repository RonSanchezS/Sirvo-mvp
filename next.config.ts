import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

// Supabase (REST, Storage y Realtime) y Sentry son los únicos orígenes externos que la app pide desde el navegador.
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
const realtime = supabase.replace(/^http/, "ws");
const sentry = process.env.NEXT_PUBLIC_SENTRY_DSN ? new URL(process.env.NEXT_PUBLIC_SENTRY_DSN).origin : "";
// shortcut: 'unsafe-inline' en script-src porque el nonce exige render dinámico y rompe el prerender parcial
// (cacheComponents); revisar si se adopta SRI (experimental.sri) o se renuncia al prerender.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabase}`,
  "font-src 'self' data:",
  `connect-src 'self' ${supabase} ${realtime} ${sentry}`,
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Las fotos de platos y el QR de cobro admiten hasta 2 MB (catalog.ts); el límite por defecto de 1 MB las cortaba
  // antes de llegar a la validación. 3 MB deja margen al multipart.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // /admin/terminos y /privacidad leen los textos legales con fs; se incluyen explícitamente en la función.
  outputFileTracingIncludes: { "/admin/terminos": ["./src/content/legal/**"], "/privacidad": ["./src/content/legal/**"] },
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

const uploadSourceMaps = Boolean(process.env.SENTRY_AUTH_TOKEN);

// Sin SENTRY_AUTH_TOKEN (CI, local) no se suben source maps y el build no muestra avisos de Sentry.
export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: { disable: !uploadSourceMaps },
  silent: !uploadSourceMaps,
  telemetry: false,
});
