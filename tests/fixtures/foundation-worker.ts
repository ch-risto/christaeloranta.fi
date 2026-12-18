import {
  normalizeImage,
  multipartImage,
} from '../../src/server/media/images.ts';
import {
  managedClient,
  verifyAdminToken,
} from '../../src/server/auth/managed.ts';
import { stripeTestClient } from '../../src/server/integrations/stripe.ts';

export default {
  async fetch(
    request: Request,
    env: { IMAGES: Parameters<typeof normalizeImage>[1] },
  ) {
    try {
      const url = new URL(request.url);
      if (url.pathname === '/image') {
        const image = await normalizeImage(
          await multipartImage(request),
          env.IMAGES,
        );
        return new Response(image.bytes, {
          headers: {
            'Content-Type': 'image/webp',
            'Cache-Control': 'private, no-store',
          },
        });
      }
      if (url.pathname === '/jwt') {
        // Fixture-origin transport is local only; it is not present in the application Worker.
        const input = (await request.json()) as {
          token: string;
          issuer: string;
          jwk: JsonWebKey;
        };
        const origin = new URL(input.issuer).origin;
        const claims = JSON.parse(
          atob(
            input.token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'),
          ),
        );
        const client = managedClient(
          origin,
          'sb_publishable_fictional_fixture',
          async (url) =>
            new URL(String(url)).pathname.endsWith('/user')
              ? Response.json({ id: claims.sub })
              : Response.json({ keys: [input.jwk] }),
        );
        const identity = await verifyAdminToken(
          client,
          input.issuer,
          input.token,
        );
        return Response.json({ aal: identity.assurance });
      }
      if (url.pathname === '/signature') {
        const input = (await request.json()) as {
          payload: string;
          signature: string;
        };
        const stripe = stripeTestClient('sk_test_fixture_only');
        const { default: Stripe } = await import('stripe');
        const event = await stripe.webhooks.constructEventAsync(
          input.payload,
          input.signature,
          'fictional-webhook-signing-secret',
          300,
          Stripe.createSubtleCryptoProvider(),
        );
        return Response.json({ id: event.id, livemode: event.livemode });
      }
      return new Response('Not found', { status: 404 });
    } catch (error) {
      return new Response(
        'Rejected: ' + (error instanceof Error ? error.message : 'invalid'),
        { status: 400 },
      );
    }
  },
};
