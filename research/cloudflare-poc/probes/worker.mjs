// Isolated compatibility probes, not webshop endpoints. Only bundled by local tests.
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { Client } from 'pg';

const supabaseUrl = 'https://supabase.poc.invalid';
const stripe = new Stripe('local-poc-not-a-stripe-key', {
  httpClient: Stripe.createFetchHttpClient(),
});
const json = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
    },
  });
const supabase = (authorization) =>
  createClient(supabaseUrl, 'local-publishable-fixture', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: authorization ? { Authorization: authorization } : {} },
  });

async function authorize(request, resource = 'project-one') {
  const token = request.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!token) return null;
  try {
    const { data, error } = await supabase().auth.getClaims(token);
    const claims = data?.claims;
    if (
      error ||
      claims?.iss !== `${supabaseUrl}/auth/v1` ||
      claims?.aud !== 'authenticated' ||
      claims?.sub !== 'fictional-owner' ||
      claims?.aal !== 'aal2' ||
      resource !== 'project-one'
    )
      return null;
    return claims;
  } catch {
    return null;
  }
}

async function database(env) {
  const url = new URL(env.POC_DATABASE_URL);
  if (
    !['127.0.0.1', 'localhost'].includes(url.hostname) ||
    url.port !== '55439'
  ) {
    throw new Error('PoC accepts only its isolated loopback database.');
  }
  const client = new Client({
    connectionString: env.HYPERDRIVE?.connectionString ?? url.href,
  });
  await client.connect();
  return client;
}

async function transact(env, rollback) {
  const db = await database(env);
  try {
    await db.query('BEGIN');
    await db.query(
      "UPDATE poc_values SET value = value - 1 WHERE id = 'source' AND value > 0 RETURNING value",
    );
    await db.query(
      "UPDATE poc_values SET value = value + 1 WHERE id = 'target'",
    );
    if (rollback) throw new Error('intentional rollback');
    await db.query('COMMIT');
    return json({ committed: true });
  } catch (error) {
    await db.query('ROLLBACK');
    if (rollback) return json({ rolledBack: true });
    throw error;
  } finally {
    await db.end();
  }
}

async function drain(env) {
  const db = await database(env);
  let claimed;
  try {
    claimed =
      await db.query(`UPDATE poc_jobs SET state='processing', attempts=attempts+1,
      lease_until=now()+interval '10 seconds' WHERE id IN
      (SELECT id FROM poc_jobs WHERE state='pending' OR (state='processing' AND lease_until<now())
      ORDER BY id FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING id`);
    if (!claimed.rowCount) return;
    const id = claimed.rows[0].id;
    const response = await fetch('https://delivery.poc.invalid/send', {
      method: 'POST',
      headers: { 'Idempotency-Key': `poc-job-${id}` },
      body: 'fictional payload',
    });
    if (!response.ok) throw new Error('fixture delivery failure');
    await db.query(
      "UPDATE poc_jobs SET state='sent', lease_until=NULL WHERE id=$1",
      [id],
    );
  } catch (error) {
    if (claimed?.rowCount)
      await db.query(
        "UPDATE poc_jobs SET state='pending', lease_until=NULL WHERE id=$1",
        [claimed.rows[0].id],
      );
    throw error;
  } finally {
    await db.end();
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/stripe') {
      try {
        const event = await stripe.webhooks.constructEventAsync(
          await request.text(),
          request.headers.get('stripe-signature') ?? '',
          'local-webhook-fixture-only',
          undefined,
          Stripe.createSubtleCryptoProvider(),
        );
        return json({ type: event.type });
      } catch {
        return json({ error: 'invalid signature' }, 400);
      }
    }
    if (url.pathname === '/stripe-api') {
      const session = await stripe.checkout.sessions.create(
        {
          mode: 'payment',
          line_items: [
            {
              price_data: {
                currency: 'eur',
                unit_amount: 100,
                product_data: { name: 'Fictional probe' },
              },
              quantity: 1,
            },
          ],
          success_url: 'https://example.invalid/success',
        },
        { idempotencyKey: 'local-fixture-attempt' },
      );
      return json({ id: session.id });
    }
    if (url.pathname === '/auth') {
      const allowed = await authorize(request);
      return json({ authorized: !!allowed }, allowed ? 200 : 403);
    }
    if (url.pathname === '/rest') {
      const { data, error } = await supabase().from('probe').select('id');
      return json({ data, error: error?.message });
    }
    if (url.pathname === '/private-image') {
      if (
        !(await authorize(
          request,
          url.searchParams.get('project') ?? 'project-one',
        ))
      )
        return json({ error: 'forbidden' }, 403);
      const { data, error } = await supabase(
        request.headers.get('Authorization'),
      )
        .storage.from('private-probe')
        .download('fictional.jpg');
      if (error) return json({ error: error.message }, 502);
      return new Response(data, {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'private, no-store',
          'Referrer-Policy': 'no-referrer',
        },
      });
    }
    if (url.pathname === '/image') {
      if (!(await authorize(request))) return json({ error: 'forbidden' }, 403);
      const form = await request.formData();
      const file = form.get('image');
      if (!(file instanceof File) || file.size > 2_000_000)
        return json({ error: 'invalid upload' }, 400);
      // Exercises the image binding; a complete production validation/quarantine pipeline is out of scope.
      const result = await env.IMAGES.input(file.stream())
        .transform({ width: 32 })
        .output({ format: 'image/webp' });
      return new Response(result.image(), {
        headers: {
          'Content-Type': 'image/webp',
          'Cache-Control': 'private, no-store',
        },
      });
    }
    if (url.pathname === '/transaction')
      return transact(env, url.searchParams.has('rollback'));
    if (url.pathname === '/job') {
      try {
        await drain(env);
        return json({ drained: true });
      } catch {
        return json({ retry: true }, 503);
      }
    }
    return json({ error: 'not found' }, 404);
  },
  async scheduled(_controller, env) {
    await drain(env);
  },
};
