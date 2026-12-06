import { cp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const fixture = path.join(here, '.fixture');
await mkdir(fixture, { recursive: true });
// Copy public application inputs only. Never copy .env, .git, private docs or hosting credentials.
for (const name of ['src', 'public']) {
  await cp(path.join(root, name), path.join(fixture, name), {
    recursive: true,
  });
}
await cp(path.join(root, 'tsconfig.json'), path.join(fixture, 'tsconfig.json'));
await writeFile(
  path.join(fixture, 'package.json'),
  '{"type":"module","private":true}\n',
);
await writeFile(
  path.join(fixture, 'astro.config.mjs'),
  `
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import sitemap from '@astrojs/sitemap';
export default defineConfig({
  site: 'https://www.christaeloranta.fi',
  output: 'server',
  integrations: [icon(), sitemap({filter: page => !new URL(page).pathname.startsWith('/thank-you') && !new URL(page).pathname.startsWith('/poc-runtime')})],
  vite: {plugins: [tailwindcss()]},
  session: {driver: {entrypoint: 'unstorage/drivers/memory', name: 'memory'}},
  adapter: cloudflare({imageService: 'compile'}),
});
`,
);
await writeFile(
  path.join(fixture, 'wrangler.jsonc'),
  JSON.stringify(
    {
      name: 'atelier-local-only-poc',
      main: '../node_modules/@astrojs/cloudflare/dist/entrypoints/server.js',
      compatibility_date: '2026-03-05',
      compatibility_flags: ['nodejs_compat'],
      assets: { directory: './dist/client', binding: 'ASSETS' },
      workers_dev: false,
    },
    null,
    2,
  ),
);
// This synthetic route proves SSR. Existing prerender declarations remain untouched.
await writeFile(
  path.join(fixture, 'src/pages/poc-runtime.astro'),
  `---
export const prerender = false;
const marker = Astro.url.searchParams.get('marker') ?? 'missing';
Astro.response.headers.set('Cache-Control', 'no-store');
---
<html lang="fi"><head><title>Local SSR probe</title></head><body><h1>{marker}</h1></body></html>
`,
);
const source = await readFile(path.join(root, 'astro.config.mjs'), 'utf8');
await mkdir(path.join(here, '.evidence'), { recursive: true });
await writeFile(path.join(here, '.evidence/source-config.txt'), source);
console.log(
  'Prepared isolated public-source fixture; no environment files copied.',
);
