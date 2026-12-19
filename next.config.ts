import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // /admin/terminos lee los textos legales con fs; se incluyen explícitamente en la función.
  outputFileTracingIncludes: { "/admin/terminos": ["./src/content/legal/**"] },
  partialPrefetching: true,
  // Ningún sitio puede enmarcar la app (clickjacking en /admin y /sirvo).
  // shortcut: la CSP solo fija frame-ancestors; script-src con nonce queda pendiente («Headers de seguridad» en docs/decisiones-tecnicas.md).
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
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
