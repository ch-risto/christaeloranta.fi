import { createClient } from '@supabase/supabase-js';
import { invocationDatabase } from './db/connection.ts';
import { drain, health, type JobHandler } from './events/jobs.ts';
import {
  stripeTestClient,
  acceptTestWebhook,
  InvalidWebhook,
} from './integrations/stripe.ts';
import { approvedTestEmail } from './integrations/email.ts';
import { managedClient, AccessDenied } from './auth/managed.ts';
import {
  withAdmin,
  activateAdmin,
  requirePost,
  privateHeaders,
  privateCookieValue,
} from './auth/access.ts';
import { boundedBytes } from './http/body.ts';
import { mediaStore, privateMedia } from './media/storage.ts';
import { reportHealthyRun } from './operations/monitor.ts';

export interface FoundationEnv {
  ATELIER_MONITOR_APPROVED?: string;
  ATELIER_CRON_HEALTHCHECK_URL?: string;
  ATELIER_MODE?: string;
  HYPERDRIVE_APP?: { connectionString: string };
  HYPERDRIVE_JOBS?: { connectionString: string };
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  SUPABASE_STORAGE_KEY?: string;
  ATELIER_STORAGE_APPROVED?: string;
  ATELIER_PRIVATE_BUCKET?: string;
  ATELIER_PUBLIC_BUCKET?: string;
  STRIPE_TEST_KEY?: string;
  STRIPE_TEST_WEBHOOK_SECRET?: string;
  RESEND_TEST_KEY?: string;
  ATELIER_EMAIL_TEST_APPROVED?: string;
  ATELIER_EMAIL_FROM?: string;
  ATELIER_EMAIL_TEST_RECIPIENT?: string;
  ATELIER_ADMIN_LIFETIME_SECONDS?: string;
  ATELIER_ADMIN_IDLE_SECONDS?: string;
  ATELIER_MFA_FRESHNESS_SECONDS?: string;
}
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: privateHeaders });
const configured = (value: string | undefined) => {
  if (!value) throw new Error('Foundation configuration missing');
  return value;
};
function identity(env: FoundationEnv) {
  const url = configured(env.SUPABASE_URL);
  return {
    client: managedClient(url, configured(env.SUPABASE_PUBLISHABLE_KEY)),
    issuer: new URL(url).origin + '/auth/v1',
  };
}
function bearer(request: Request) {
  const value = request.headers.get('authorization');
  if (!value?.startsWith('Bearer ')) throw new AccessDenied();
  return value.slice(7);
}
/** Test-only provider probe. It does not confirm orders or apply payment/stock effects. */
function stripeProbe(env: FoundationEnv): JobHandler | undefined {
  if (!env.STRIPE_TEST_KEY) return;
  const stripe = stripeTestClient(env.STRIPE_TEST_KEY);
  return async (job) => {
    if (typeof job.payload.eventId !== 'string')
      throw new Error('Invalid probe');
    const event = await stripe.events.retrieve(job.payload.eventId);
    if (
      event.livemode !== false ||
      event.type !== job.payload.eventType ||
      (event.data.object as { id?: string }).id !== job.payload.objectId
    )
      throw new Error('Provider reconciliation mismatch');
    return event.id;
  };
}
export async function scheduledFoundation(env: FoundationEnv) {
  if (env.ATELIER_MODE !== 'protected-test') return;
  const pool = invocationDatabase(env.HYPERDRIVE_JOBS);
  try {
    const handlers: Parameters<typeof drain>[1] = {};
    const stripe = stripeProbe(env);
    if (stripe) handlers['stripe-reconcile'] = stripe;
    if (env.ATELIER_EMAIL_TEST_APPROVED === 'true')
      handlers.email = approvedTestEmail({
        approved: true,
        apiKey: configured(env.RESEND_TEST_KEY),
        from: configured(env.ATELIER_EMAIL_FROM),
        recipient: configured(env.ATELIER_EMAIL_TEST_RECIPIENT),
      });
    const processed = await drain(pool, handlers, {
      batch: 5,
      timeoutMs: 8000,
    });
    if (env.ATELIER_MONITOR_APPROVED === 'true')
      await reportHealthyRun((await health(pool)).ok, {
        approved: true,
        url: configured(env.ATELIER_CRON_HEALTHCHECK_URL),
      });
    return processed;
  } finally {
    await pool.end();
  }
}
export async function foundationFetch(
  request: Request,
  env: FoundationEnv,
): Promise<Response> {
  if (env.ATELIER_MODE !== 'protected-test')
    return new Response('Not found', { status: 404 });
  const path = new URL(request.url).pathname;
  const jobs =
    path === '/__foundation/health' || path === '/__foundation/stripe';
  let pool: ReturnType<typeof invocationDatabase> | undefined;
  try {
    pool = invocationDatabase(jobs ? env.HYPERDRIVE_JOBS : env.HYPERDRIVE_APP);
    if (path === '/__foundation/health' && request.method === 'GET') {
      const state = await health(pool);
      return json(state, state.ok ? 200 : 503);
    }
    if (path === '/__foundation/stripe' && request.method === 'POST') {
      const bytes = await boundedBytes(request.body, 1048576);
      const result = await acceptTestWebhook(
        pool,
        stripeTestClient(configured(env.STRIPE_TEST_KEY)),
        configured(env.STRIPE_TEST_WEBHOOK_SECRET),
        bytes,
        request.headers.get('stripe-signature') ?? '',
      );
      return json(
        { received: true, duplicate: result.duplicate },
        result.duplicate ? 200 : 202,
      );
    }
    if (path === '/__foundation/admin-check' && request.method === 'GET') {
      await withAdmin(pool, identity(env), bearer(request), async () => {});
      return json({ authorized: true });
    }
    if (path === '/__foundation/admin-activate' && request.method === 'POST') {
      requirePost(
        request,
        new URL(request.url).origin,
        request.headers.get('x-csrf-token') ?? '',
      );
      await activateAdmin(
        pool,
        identity(env),
        bearer(request),
        Number(configured(env.ATELIER_ADMIN_LIFETIME_SECONDS)),
        Number(configured(env.ATELIER_ADMIN_IDLE_SECONDS)),
        Number(configured(env.ATELIER_MFA_FRESHNESS_SECONDS)),
      );
      return json({ authorized: true });
    }
    const media =
      /^\/__foundation\/resources\/([a-f0-9-]{36})\/media\/([a-f0-9-]{36})$/.exec(
        path,
      );
    if (media && request.method === 'GET') {
      if (env.ATELIER_STORAGE_APPROVED !== 'true')
        throw new Error('Storage test not approved');
      const base = new URL(configured(env.SUPABASE_URL));
      if (base.protocol !== 'https:') throw new Error('Invalid storage origin');
      const client = createClient(
        base.origin,
        configured(env.SUPABASE_STORAGE_KEY),
        {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
          global: {
            fetch: async (input, init) => {
              if (
                new URL(input instanceof Request ? input.url : String(input))
                  .origin !== base.origin
              )
                throw new Error('Invalid storage origin');
              const signal = AbortSignal.timeout(5000);
              const response = await fetch(input, {
                ...init,
                redirect: 'error',
                signal,
              });
              return new Response(
                await boundedBytes(response.body, 3000000, signal),
                { status: response.status, headers: response.headers },
              );
            },
          },
        },
      );
      const store = mediaStore(
        client,
        configured(env.ATELIER_PRIVATE_BUCKET),
        configured(env.ATELIER_PUBLIC_BUCKET),
      );
      return await privateMedia(
        pool,
        store,
        privateCookieValue(request, '__Host-atelier-resource'),
        media[1],
        media[2],
      );
    }
    return json({ error: 'Not found' }, 404);
  } catch (error) {
    return json(
      {
        error:
          error instanceof AccessDenied
            ? 'Access denied'
            : error instanceof InvalidWebhook
              ? 'Invalid webhook'
              : 'Foundation operation unavailable',
      },
      error instanceof AccessDenied
        ? 403
        : error instanceof InvalidWebhook
          ? 400
          : 503,
    );
  } finally {
    if (pool) await pool.end();
  }
}
