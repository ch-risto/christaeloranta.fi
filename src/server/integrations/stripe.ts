import Stripe from 'stripe';
import type { Pool } from 'pg';
import { withTransaction } from '../db/transaction.ts';
import { enqueue } from '../events/jobs.ts';
export class InvalidWebhook extends Error {
  constructor() {
    super('Invalid webhook');
  }
}

export function stripeTestClient(key: string) {
  if (!key.startsWith('sk_test_'))
    throw new Error('Stripe test credentials required');
  return new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 0,
    timeout: 5000,
  });
}
export async function acceptTestWebhook(
  pool: Pool,
  stripe: Stripe,
  secret: string,
  body: Uint8Array,
  signature: string,
  now = Date.now(),
) {
  if (body.byteLength > 1048576 || signature.length > 4096)
    throw new InvalidWebhook();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      new TextDecoder('utf-8', { fatal: true }).decode(body),
      signature,
      secret,
      300,
      Stripe.createSubtleCryptoProvider(),
      now,
    );
  } catch {
    throw new InvalidWebhook();
  }
  const object = event.data.object as { id?: string };
  if (
    event.livemode !== false ||
    !/^evt_[a-zA-Z0-9_]{1,190}$/.test(event.id) ||
    typeof object.id !== 'string' ||
    !/^[a-zA-Z0-9_]{1,200}$/.test(object.id) ||
    typeof event.type !== 'string' ||
    !event.type.length ||
    event.type.length > 200
  )
    throw new InvalidWebhook();
  return withTransaction(pool, { kind: 'system' }, async (db) => {
    const inserted = await db.query(
      `INSERT INTO atelier.event_inbox(provider,event_id,event_type,object_id)
      VALUES('stripe-test',$1,$2,$3) ON CONFLICT DO NOTHING RETURNING event_id`,
      [event.id, event.type, object.id],
    );
    if (!inserted.rowCount) {
      const prior = (
        await db.query(
          "SELECT event_type,object_id FROM atelier.event_inbox WHERE provider='stripe-test' AND event_id=$1",
          [event.id],
        )
      ).rows[0];
      if (prior?.event_type !== event.type || prior?.object_id !== object.id)
        throw new Error('Webhook identity conflict');
      return { duplicate: true };
    }
    await enqueue(db, 'stripe-reconcile', 'stripe-test/' + event.id, {
      eventId: event.id,
      eventType: event.type,
      objectId: object.id,
    });
    // Receipt is durable, not a financial fulfillment decision.
    return { duplicate: false };
  });
}
