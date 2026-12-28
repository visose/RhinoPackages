import { defineConfig, fontProviders } from "astro/config";
import react from "@astrojs/react";
import tailwind from "@tailwindcss/vite";
import { site } from "./src/links";

const measurementId = process.env.GA4_MEASUREMENT_ID;
if (measurementId && !/^G-[A-Z0-9]+$/.test(measurementId))
  throw new Error("Expected a GA4 measurement ID starting with G-.");

export default defineConfig({
  site,
  trailingSlash: "always",
  outDir: "../artifacts/web",
  cacheDir: "../artifacts/cache/astro",
  integrations: [react()],
  fonts: [
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.local(),
      options: {
        variants: [
          {
            src: ["@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"],
            weight: "100 900",
            display: "optional",
          },
        ],
      },
    },
  ],
  vite: { cacheDir: "../artifacts/cache/vite", plugins: [tailwind()] },
  devToolbar: { enabled: false },
  security: {
    csp: {
      scriptDirective: {
        resources: measurementId ? ["'self'", "https://www.googletagmanager.com"] : ["'self'"],
      },
      directives: [
        "default-src 'self'",
        measurementId
          ? "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com"
          : "connect-src 'self'",
        "img-src 'self' https: data:",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
      ],
    },
  },
});
