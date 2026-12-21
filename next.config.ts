import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Las fotos de platos y el QR de cobro admiten hasta 2 MB (catalog.ts); el límite por defecto de 1 MB las cortaba
  // antes de llegar a la validación. 3 MB deja margen al multipart.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  // /admin/terminos y /privacidad leen los textos legales con fs; se incluyen explícitamente en la función.
  outputFileTracingIncludes: { "/admin/terminos": ["./src/content/legal/**"], "/privacidad": ["./src/content/legal/**"] },
  partialPrefetching: true,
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
