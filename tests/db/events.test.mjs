import assert from 'node:assert/strict';
import test from 'node:test';
import { createTestCluster } from './cluster.mjs';
import { foundation } from './setup.mjs';
import { withTransaction } from '../../src/server/db/transaction.ts';
import {
  enqueue,
  claim,
  finish,
  drain,
  health,
  applyInbox,
} from '../../src/server/events/jobs.ts';
import {
  acceptTestWebhook,
  stripeTestClient,
} from '../../src/server/integrations/stripe.ts';
import { approvedTestEmail } from '../../src/server/integrations/email.ts';

test(
  'durable events and outbox on real PostgreSQL (no external services)',
  { timeout: 240000 },
  async (t) => {
    const cluster = await createTestCluster();
    t.after(() => cluster.close());
    const { maintenance, jobs, runtime } = await foundation(cluster);
    let now = new Date('2026-12-18T12:00:00Z');
    const clock = () => now;
    const reset = () =>
      maintenance.query(
        'TRUNCATE atelier.durable_jobs,atelier.event_inbox,atelier.job_heartbeat',
      );
    const add = (
      key,
      payload = { subject: 'Fictional', text: 'Fictional fixture only' },
    ) =>
      withTransaction(jobs, { kind: 'system' }, (db) =>
        enqueue(db, 'email', key, payload, now),
      );
    await t.test(
      'enqueue shares transaction rollback, dedupes and rejects conflicting intent',
      async () => {
        await assert.rejects(
          withTransaction(jobs, { kind: 'system' }, async (db) => {
            await enqueue(db, 'email', 'rollback', {}, now);
            throw new Error('rollback');
          }),
        );
        assert.equal(
          (await maintenance.query('SELECT * FROM atelier.durable_jobs'))
            .rowCount,
          0,
        );
        const id = await add('same');
        assert.equal(await add('same'), id);
        await assert.rejects(add('same', { text: 'changed' }), /conflict/);
        await assert.rejects(
          withTransaction(runtime, { kind: 'system' }, async () => {}),
          /Unsafe/,
        );
        for (const table of ['atelier.admin_memberships', 'auth.sessions'])
          await assert.rejects(jobs.query('SELECT * FROM ' + table), {
            code: '42501',
          });
        await reset();
      },
    );
    await t.test(
      'two claimants cannot own one lease; a stale worker cannot acknowledge after recovery',
      async () => {
        await add('lease');
        const results = await Promise.all([claim(jobs, now), claim(jobs, now)]);
        const first = results.find(Boolean);
        assert.equal(results.filter(Boolean).length, 1);
        now = new Date(now.getTime() + 31000);
        const recovered = await claim(jobs, now);
        assert.equal(recovered.id, first.id);
        assert.notEqual(recovered.lease_token, first.lease_token);
        assert.equal(await finish(jobs, first, now), false);
        assert.equal(await finish(jobs, recovered, now, 'fixture-id'), true);
        assert.equal(await claim(jobs, now), undefined);
        await reset();
      },
    );
    await t.test(
      'retry/backoff, timeout, dead-letter and heartbeat expose no payload',
      async () => {
        await add('retry');
        await maintenance.query(
          'UPDATE atelier.durable_jobs SET max_attempts=2',
        );
        await drain(
          jobs,
          {
            email: async () => {
              throw new Error('private fixture text must not be stored');
            },
          },
          { batch: 1, timeoutMs: 100, clock },
        );
        assert.equal(await claim(jobs, now), undefined);
        now = new Date(now.getTime() + 10000);
        await drain(
          jobs,
          { email: async () => new Promise(() => {}) },
          { batch: 1, timeoutMs: 20, clock },
        );
        const state = (
          await maintenance.query(
            'SELECT state,failure_code FROM atelier.durable_jobs',
          )
        ).rows[0];
        assert.deepEqual(state, {
          state: 'dead',
          failure_code: 'attempt_limit',
        });
        const status = await health(jobs, now);
        assert.equal(status.ok, false);
        assert.equal(status.dead, 1);
        assert.doesNotMatch(
          JSON.stringify(status),
          /Fictional|subject|private/,
        );
        await reset();
        await drain(jobs, {}, { batch: 1, timeoutMs: 20, clock });
        assert.equal((await health(jobs, now)).ok, true);
        assert.equal(
          (await health(jobs, new Date(now.getTime() + 601000))).ok,
          false,
        );
        await reset();
      },
    );
    await t.test(
      'official Stripe raw-body signature, test mode, duplicate and reordered receipts',
      async () => {
        assert.throws(() => stripeTestClient('sk_live_fictional'), /test/);
        const stripe = stripeTestClient('sk_test_fixture_only'),
          secret = 'fictional-webhook-signing-secret';
        const event = (id = 'evt_fixture_one', extra = {}) =>
          JSON.stringify({
            id,
            object: 'event',
            livemode: false,
            type: 'checkout.session.completed',
            data: { object: { id: 'cs_test_fixture' } },
            ...extra,
          });
        const header = (payload) =>
          stripe.webhooks.generateTestHeaderString({ payload, secret });
        const accept = (payload) =>
          acceptTestWebhook(
            jobs,
            stripe,
            secret,
            new TextEncoder().encode(payload),
            header(payload),
          );
        const payload = event();
        assert.deepEqual(await accept(payload), { duplicate: false });
        assert.deepEqual(await accept(payload), { duplicate: true });
        await accept(
          event('evt_fixture_later', { type: 'payment_intent.succeeded' }),
        );
        await accept(
          event('evt_fixture_earlier', { type: 'checkout.session.expired' }),
        );
        assert.equal(
          (await maintenance.query('SELECT * FROM atelier.event_inbox'))
            .rowCount,
          3,
        );
        assert.equal(
          (await maintenance.query('SELECT * FROM atelier.durable_jobs'))
            .rowCount,
          3,
        );
        await assert.rejects(
          accept(event('evt_fixture_live', { livemode: true })),
          /Invalid webhook/,
        );
        await assert.rejects(
          acceptTestWebhook(
            jobs,
            stripe,
            secret,
            new TextEncoder().encode(payload + ' '),
            header(payload),
          ),
          /Invalid webhook/,
        );
        await assert.rejects(
          accept(
            event('evt_fixture_one', { data: { object: { id: 'other' } } }),
          ),
          /conflict/,
        );
        assert.equal(
          (
            await maintenance.query(
              'SELECT * FROM atelier.event_inbox WHERE applied_at IS NOT NULL',
            )
          ).rowCount,
          0,
        );
        await reset();
      },
    );
    await t.test(
      'inbox application, effects and fenced acknowledgement roll back and commit together',
      async () => {
        const stripe = stripeTestClient('sk_test_fixture_only'),
          secret = 'fictional-webhook-signing-secret';
        const payload = JSON.stringify({
          id: 'evt_apply_fixture',
          livemode: false,
          type: 'payment_intent.succeeded',
          data: { object: { id: 'pi_fixture' } },
        });
        await acceptTestWebhook(
          jobs,
          stripe,
          secret,
          new TextEncoder().encode(payload),
          stripe.webhooks.generateTestHeaderString({ payload, secret }),
        );
        await maintenance.query(
          'CREATE TABLE atelier.fixture_effects(event_id text PRIMARY KEY); GRANT SELECT,INSERT ON atelier.fixture_effects TO atelier_jobs',
        );
        let job = await claim(jobs, new Date());
        await assert.rejects(
          applyInbox(jobs, job, new Date(), async (db) => {
            await db.query(
              "INSERT INTO atelier.fixture_effects VALUES('evt_apply_fixture')",
            );
            throw new Error('crash');
          }),
        );
        assert.equal(
          (await maintenance.query('SELECT * FROM atelier.fixture_effects'))
            .rowCount,
          0,
        );
        assert.equal(
          (
            await maintenance.query(
              'SELECT * FROM atelier.event_inbox WHERE applied_at IS NOT NULL',
            )
          ).rowCount,
          0,
        );
        const future = new Date(Date.now() + 31000);
        job = await claim(jobs, future);
        assert.equal(
          await applyInbox(jobs, job, future, (db) =>
            db.query(
              "INSERT INTO atelier.fixture_effects VALUES('evt_apply_fixture')",
            ),
          ),
          true,
        );
        assert.equal(
          await applyInbox(jobs, job, future, async () =>
            assert.fail('duplicate application'),
          ),
          false,
        );
        assert.equal(
          (await maintenance.query('SELECT * FROM atelier.fixture_effects'))
            .rowCount,
          1,
        );
        await reset();
      },
    );
    await t.test(
      'approved-only Resend adapter fixes recipient and stops ambiguous delivery after the idempotency window',
      async () => {
        assert.throws(() =>
          approvedTestEmail({
            approved: false,
            apiKey: 'fixture',
            from: 'fixture@example.invalid',
            recipient: 'owner@example.invalid',
          }),
        );
        const calls = [];
        const handler = approvedTestEmail({
          approved: true,
          apiKey: 'fixture-only',
          from: 'fixture@example.invalid',
          recipient: 'owner@example.invalid',
          clock,
          transport: async (url, init) => {
            calls.push({
              url,
              headers: init.headers,
              body: JSON.parse(init.body),
            });
            return Response.json({ id: 'fictional-resend-id' });
          },
        });
        await add('email-stable');
        await drain(
          jobs,
          { email: handler },
          { batch: 1, timeoutMs: 100, clock },
        );
        assert.equal(calls.length, 1);
        assert.equal(calls[0].headers['Idempotency-Key'], 'email-stable');
        assert.deepEqual(calls[0].body.to, ['owner@example.invalid']);
        await add('email-old');
        await maintenance.query(
          "UPDATE atelier.durable_jobs SET first_attempt_at=$1 WHERE idempotency_key='email-old'",
          [new Date(now.getTime() - 86400001)],
        );
        await drain(
          jobs,
          { email: handler },
          { batch: 1, timeoutMs: 100, clock },
        );
        assert.equal(calls.length, 1);
        assert.equal(
          (
            await maintenance.query(
              "SELECT failure_code FROM atelier.durable_jobs WHERE idempotency_key='email-old'",
            )
          ).rows[0].failure_code,
          'delivery_window_expired',
        );
      },
    );
  },
);
