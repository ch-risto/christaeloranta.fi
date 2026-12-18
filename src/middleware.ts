import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  // frame-ancestors is header-only; Astro emits its complete CSP header for SSR.
  // Prerendered pages get this directive from the hosting configuration instead.
  const response = await next();
  if (context.isPrerendered) return response;
  const headers = new Headers(response.headers);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()',
  );
  headers.set('X-Frame-Options', 'DENY');
  // Match the observed public production policy; do not extend it to subdomains.
  headers.set('Strict-Transport-Security', 'max-age=63072000');
  if (context.url.hostname.endsWith('.workers.dev')) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  // Framework error responses may not include Astro's page CSP. Preserve the
  // same baseline as static assets rather than returning frame protection alone.
  const csp =
    headers.get('Content-Security-Policy') ??
    "base-uri 'self'; object-src 'none'; form-action 'self' https://api.web3forms.com;";
  headers.set('Content-Security-Policy', `${csp} frame-ancestors 'none';`);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
