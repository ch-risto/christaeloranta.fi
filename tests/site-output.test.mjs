import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const output = path.resolve('.vercel/output');
const staticRoot = path.join(output, 'static');
const entry = (
  await import(
    pathToFileURL(
      path.join(output, 'functions/_render.func/dist/server/entry.mjs'),
    ).href
  )
).default;
const readStatic = (file) => readFile(path.join(staticRoot, file), 'utf8');
const ssrResponse = await entry.fetch(
  new Request('https://www.christaeloranta.fi/thank-you'),
);
const pages = new Map([
  ['/', await readStatic('index.html')],
  ['/about', await readStatic('about/index.html')],
  ['/contact', await readStatic('contact/index.html')],
  ['/thank-you', await ssrResponse.text()],
]);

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

test('hosting-wide headers cover prerender and SSR paths without changing HSTS', async () => {
  const config = JSON.parse(await readFile('vercel.json', 'utf8'));
  assert.equal(config.headers.length, 3);
  assert.equal(config.headers[0].source, '/(.*)');
  const headers = Object.fromEntries(
    config.headers[0].headers.map(({ key, value }) => [
      key.toLowerCase(),
      value,
    ]),
  );
  const cspHeader = config.headers[1];
  assert.equal(cspHeader.source, '/:page(about|contact)');
  assert.match(cspHeader.headers[0].value, /frame-ancestors 'none'/);
  // The host did not match '/' with an optional named route parameter.
  // Root therefore needs an explicit rule, separate from the SSR policy.
  const rootCsp = config.headers.find((rule) => rule.source === '/');
  assert.ok(rootCsp, 'the prerendered home page has an explicit header rule');
  assert.equal(rootCsp.headers[0].value, cspHeader.headers[0].value);
  assert.match(
    ssrResponse.headers.get('content-security-policy'),
    /frame-ancestors 'none'/,
  );
  assert.equal(headers['x-frame-options'], 'DENY');
  assert.equal(headers['x-content-type-options'], 'nosniff');
  assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin');
  assert.match(headers['permissions-policy'], /camera=\(\)/);
  assert.equal(headers['strict-transport-security'], undefined);
});
