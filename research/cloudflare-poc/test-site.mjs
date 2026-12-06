import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const cli = fileURLToPath(
  new URL('./node_modules/wrangler/bin/wrangler.js', import.meta.url),
);
const server = spawn(
  process.execPath,
  [
    cli,
    'dev',
    '--config',
    '.fixture/dist/server/wrangler.json',
    '--local',
    '--ip',
    '127.0.0.1',
    '--port',
    '8791',
  ],
  {
    cwd: here,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  },
);
let log = '';
server.stdout.on('data', (chunk) => {
  log += chunk;
});
server.stderr.on('data', (chunk) => {
  log += chunk;
});
const origin = 'http://127.0.0.1:8791';
try {
  let ready = false;
  for (let attempt = 0; attempt < 150; attempt++) {
    try {
      if ((await fetch(`${origin}/poc-runtime?marker=ready`)).ok) {
        ready = true;
        break;
      }
    } catch {
      /* local startup */
    }
    if (server.exitCode !== null) break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(ready, `Local workerd did not start: ${log.slice(-3000)}`);
  const results = [];
  for (const route of [
    '/',
    '/about',
    '/contact',
    '/thank-you',
    '/robots.txt',
    '/sitemap-index.xml',
    '/sitemap-0.xml',
    '/llms.txt',
    '/Eloranta-CV.pdf',
  ]) {
    const response = await fetch(origin + route);
    assert.equal(response.status, 200, route);
    const body = await response.text();
    if (['/', '/about', '/contact', '/thank-you'].includes(route)) {
      assert.match(body, /<html[^>]+lang="fi"/);
      assert.match(body, /rel="canonical"/);
      assert.match(body, /application\/ld\+json/);
      if (['/', '/contact'].includes(route))
        assert.match(body, /id="contact-form"/);
      for (const match of body.matchAll(/(?:src|href)="([^"#]+)"/g)) {
        if (match[1].startsWith('/_astro/') || match[1].startsWith('/logos/')) {
          const asset = await fetch(origin + match[1]);
          assert.equal(asset.status, 200, `Asset ${match[1]}`);
        }
      }
    }
    results.push({ route, status: response.status });
  }
  for (const marker of ['request-one', 'request-two']) {
    const body = await (
      await fetch(`${origin}/poc-runtime?marker=${marker}`)
    ).text();
    assert.ok(body.includes(`<h1>${marker}</h1>`), 'SSR must vary by request');
  }
  await mkdir(new URL('./.evidence/', import.meta.url), { recursive: true });
  await writeFile(
    new URL('./.evidence/site-results.json', import.meta.url),
    JSON.stringify(
      {
        results,
        ssr: 'passed',
        assets: 'passed',
        forms: 'HTML preserved; no external submission',
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({ routes: results.length, ssr: 'passed', assets: 'passed' }),
  );
} finally {
  server.kill();
  await writeFile(new URL('./.evidence/site-server.log', import.meta.url), log);
}
