import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { startRuntime } from './runtime.mjs';

const staticRoot = path.resolve('dist/client');
const runtime = await startRuntime();
after(() => runtime.stop());
const readStatic = (file) => readFile(path.join(staticRoot, file), 'utf8');
const responses = new Map();
const pages = new Map();
for (const route of ['/', '/about', '/contact', '/thank-you']) {
  let response = await runtime.fetch(route);
  if ([301, 302, 307, 308].includes(response.status)) {
    assert.ok(['/about', '/contact'].includes(route));
    assert.equal(
      new URL(response.headers.get('location'), 'https://local.invalid')
        .pathname,
      route + '/',
    );
    await response.body?.cancel();
    response = await runtime.fetch(route + '/');
  }
  assert.equal(response.status, 200, route);
  responses.set(route, response);
  pages.set(route, await response.text());
}
const ssrResponse = responses.get('/thank-you');

for (const [route, html] of pages) {
  test(`${route}: SEO, resources and CSP survive build/SSR`, async () => {
    assert.match(html, /<html[^>]+lang="fi"/);
    const canonical = html.match(/rel="canonical" href="([^"]+)"/)?.[1];
    assert.ok(canonical);
    assert.equal(new URL(canonical).origin, 'https://www.christaeloranta.fi');
    assert.equal(new URL(canonical).pathname.replace(/\/$/, '') || '/', route);
    assert.match(html, /"@type":"Person"/);
    assert.doesNotMatch(
      html,
      /googletagmanager|google-analytics|gtag\(|G-701PQXH826/,
    );
    assert.equal(
      /name="robots" content="noindex, nofollow"/.test(html),
      route === '/thank-you',
    );
    const policy =
      route === '/thank-you'
        ? ssrResponse.headers.get('content-security-policy')
        : html.match(
            /http-equiv="content-security-policy" content="([^"]+)"/i,
          )?.[1];
    assert.ok(policy, 'Astro emitted a CSP policy');
    const scriptPolicy = policy.match(/(?:^|;)\s*script-src\s+([^;]+)/)?.[1];
    assert.ok(scriptPolicy);
    assert.doesNotMatch(scriptPolicy, /unsafe-inline|unsafe-eval|https:/);
    for (const [, attributes, body] of html.matchAll(
      /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
    )) {
      if (!body.trim() || /\bsrc=/.test(attributes)) continue;
      const digest = createHash('sha256').update(body).digest('base64');
      assert.ok(
        scriptPolicy.includes(`'sha256-${digest}'`),
        'Every inline script has a matching CSP hash',
      );
    }
    // Same-origin fonts, images, scripts and style sheets resolve in the output.
    for (const [, resource] of html.matchAll(
      /(?:src|href)="(\/(?:_astro|logos|images)\/[^"#]+)"/g,
    )) {
      await readFile(path.join(staticRoot, decodeURIComponent(resource)));
      const asset = await runtime.fetch(resource);
      assert.equal(asset.status, 200, resource);
      await asset.body?.cancel();
    }
    if (route !== '/thank-you') {
      assert.match(html, /href="#main-content"[^>]*>Siirry sisältöön/);
      assert.match(html, /<main[^>]*id="main-content"[^>]*tabindex="-1"/);
    }
  });
}

test('accordion content has native keyboard/no-JS controls', () => {
  const html = pages.get('/');
  assert.equal(
    (html.match(/<details class="group" name="site-questions"/g) ?? []).length,
    4,
  );
  assert.doesNotMatch(html, /data-accordion-target/);
  assert.match(
    html,
    /<summary[^>]*>[\s\S]*?<h2 id="accordion-flush-1-heading"/,
  );
  assert.doesNotMatch(html, /id="accordion-flush-\d-body"[^>]*class="hidden"/);
});

test('both contact forms use fixed POST with a no-JS provider redirect and accessible fields', () => {
  for (const route of ['/', '/contact']) {
    const html = pages.get(route);
    assert.match(
      html,
      /<form[^>]*action="https:\/\/api\.web3forms\.com\/submit"[^>]*method="post"/,
    );
    assert.match(
      html,
      /name="redirect" value="https:\/\/www\.christaeloranta\.fi\/thank-you"/,
    );
    assert.match(html, /name="botcheck"/);
    assert.match(html, /id="form-status" role="status" aria-live="polite"/);
    for (const name of ['name', 'email', 'message']) {
      assert.ok(html.includes(`for="${name}"`));
      assert.ok(html.includes(`id="${name}-error"`));
    }
    assert.match(html, /Lähetä viesti/);
    assert.doesNotMatch(html, />\s*Submit\s*</);
  }
});

test('sitemap excludes thank-you and retains public pages; CV is unchanged', async () => {
  const sitemap = await readStatic('sitemap-0.xml');
  assert.doesNotMatch(sitemap, /thank-you/);
  for (const route of ['/about', '/contact'])
    assert.ok(sitemap.includes(`https://www.christaeloranta.fi${route}`));
  assert.deepEqual(
    await readFile(path.join(staticRoot, 'Eloranta-CV.pdf')),
    await readFile('public/Eloranta-CV.pdf'),
  );
});

test('workerd headers cover prerender and SSR with the observed production HSTS scope', () => {
  for (const [route, response] of responses) {
    const headers = response.headers;
    assert.match(
      headers.get('content-security-policy'),
      /frame-ancestors 'none'/,
      route,
    );
    assert.equal(headers.get('x-frame-options'), 'DENY', route);
    assert.equal(headers.get('x-content-type-options'), 'nosniff', route);
    assert.equal(
      headers.get('referrer-policy'),
      'strict-origin-when-cross-origin',
      route,
    );
    assert.equal(
      headers.get('permissions-policy'),
      'camera=(), microphone=(), geolocation=(), payment=()',
      route,
    );
    assert.equal(
      headers.get('strict-transport-security'),
      'max-age=63072000',
      route,
    );
    assert.equal(
      headers.get('x-robots-tag'),
      null,
      'local public-site responses remain indexable',
    );
  }
});

test('workerd serves every built font and CV, robots and sitemap', async () => {
  const { readdir } = await import('node:fs/promises');
  const fonts = (await readdir(path.join(staticRoot, '_astro'))).filter(
    (file) => file.endsWith('.woff2'),
  );
  assert.ok(fonts.length >= 9);
  for (const route of [
    ...fonts.map((file) => '/_astro/' + file),
    '/Eloranta-CV.pdf',
    '/robots.txt',
    '/sitemap-index.xml',
    '/sitemap-0.xml',
  ]) {
    const response = await runtime.fetch(route);
    assert.equal(response.status, 200, route);
    await response.body?.cancel();
  }
});

test('built combined Worker keeps its unconfigured scheduler closed', async () => {
  const response = await runtime.fetch(
    '/cdn-cgi/local/scheduled?cron=*+*+*+*+*',
  );
  assert.equal(response.status, 200);
  await response.body?.cancel();
});

test('workerd returns 404 for unknown paths and private/build inputs', async () => {
  for (const route of [
    '/not-a-real-route',
    '/__foundation/health',
    '/__foundation/admin-check',
    '/__foundation/stripe',
    '/atelier-spec.md',
    '/docs/private/test-report.md',
    '/.env',
    '/.dev.vars',
    '/_headers',
    '/wrangler.jsonc',
    '/server/entry.mjs',
    '/.git/config',
  ]) {
    const response = await runtime.fetch(route);
    assert.equal(response.status, 404, route);
    assert.equal(response.headers.get('x-frame-options'), 'DENY');
    assert.match(
      response.headers.get('content-security-policy'),
      /base-uri 'self'/,
    );
    assert.match(
      response.headers.get('content-security-policy'),
      /object-src 'none'/,
    );
    assert.match(
      response.headers.get('content-security-policy'),
      /form-action 'self' https:\/\/api\.web3forms\.com/,
    );
    assert.doesNotMatch(
      await response.text(),
      /E:\\Projects|\.env=.*|service_role/,
    );
  }
});

test('workerd canonical asset redirects preserve the query without serving duplicate HTML', async () => {
  const response = await runtime.fetch('/about/index.html?check=1', {
    redirect: 'manual',
  });
  assert.ok([301, 302, 307, 308].includes(response.status));
  const target = new URL(
    response.headers.get('location'),
    'https://local.invalid',
  );
  assert.equal(target.pathname, '/about/');
  assert.equal(target.search, '?check=1');
  await response.body?.cancel();
});

test('workers.dev responses are noindex for static assets and SSR', async () => {
  for (const route of ['/', '/thank-you', '/Eloranta-CV.pdf']) {
    const response = await runtime.fetch(
      'https://fixture.owner.workers.dev' + route,
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get('x-robots-tag'), /noindex/);
    await response.body?.cancel();
  }
});

test('build config cannot expose an endpoint or auto-provision unused services', async () => {
  const config = JSON.parse(
    await readFile('dist/server/wrangler.json', 'utf8'),
  );
  assert.equal(config.workers_dev, false);
  assert.equal(config.preview_urls, false);
  assert.equal(config.routes, undefined);
  for (const service of [
    'kv_namespaces',
    'r2_buckets',
    'd1_databases',
    'hyperdrive',
    'services',
  ]) {
    assert.deepEqual(config[service], [], service);
  }
  assert.equal(config.images, undefined);
});

test('existing Vercel integration cannot build this migration branch for the wrong host', () => {
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "await import('./astro.config.mjs')"],
    {
      cwd: process.cwd(),
      env: { ...process.env, VERCEL: '1' },
      encoding: 'utf8',
      timeout: 15000,
    },
  );
  assert.equal(result.error, undefined);
  assert.notEqual(result.status, 0);
  assert.match(
    result.stderr,
    /Vercel preview builds are intentionally stopped/,
  );
});
