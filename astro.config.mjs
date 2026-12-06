// @ts-check
import { defineConfig } from 'astro/config';
import { createHash } from 'node:crypto';
import { getPersonSchema } from './src/data/schema.ts';

import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';

import vercel from '@astrojs/vercel';

import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://www.christaeloranta.fi',
  output: 'server',
  security: {
    csp: {
      // Build-time hash also covers streamed SSR, before layout rendering.
      scriptDirective: {
        hashes: [
          `sha256-${createHash('sha256').update(JSON.stringify(getPersonSchema())).digest('base64')}`,
        ],
      },
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "frame-src 'none'",
        "connect-src 'self' https://api.web3forms.com",
        "form-action 'self' https://api.web3forms.com",
      ],
      // Existing decorative background/filter attributes; executable inline
      // JavaScript remains disallowed unless Astro provides its content hash.
      styleDirective: {
        resources: [
          { resource: "'self'", kind: 'element' },
          { resource: "'unsafe-inline'", kind: 'attribute' },
        ],
      },
    },
  },
  integrations: [
    icon(),
    sitemap({
      filter: (page) => !new URL(page).pathname.startsWith('/thank-you'),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },

  adapter: vercel(),
});
