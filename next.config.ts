import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // /admin/terminos lee los textos legales con fs; se incluyen explícitamente en la función.
  outputFileTracingIncludes: { "/admin/terminos": ["./src/content/legal/**"] },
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

export default nextConfig;
