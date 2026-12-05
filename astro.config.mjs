// @ts-check
import { defineConfig } from "astro/config";

import tailwindcss from "@tailwindcss/vite";
import icon from "astro-icon";

import vercel from "@astrojs/vercel";

import sitemap from "@astrojs/sitemap";

// https://astro.build/config
export default defineConfig({
  site: "https://www.christaeloranta.fi",
  output: "server",
  integrations: [
    icon(),
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith("/thank-you"),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },

  adapter: vercel(),
});
