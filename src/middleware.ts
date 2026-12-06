import { defineMiddleware } from 'astro:middleware';

export const onRequest = defineMiddleware(async (context, next) => {
  // frame-ancestors is header-only; Astro emits its complete CSP header for SSR.
  // Prerendered pages get this directive from the hosting configuration instead.
  const response = await next();
  if (context.isPrerendered) return response;
  const headers = new Headers(response.headers);
  const csp = headers.get('Content-Security-Policy') ?? '';
  headers.set('Content-Security-Policy', `${csp} frame-ancestors 'none';`);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
