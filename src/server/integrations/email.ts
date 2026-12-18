import { PermanentJobFailure, type JobHandler } from '../events/jobs.ts';
import { boundedBytes } from '../http/body.ts';

export function approvedTestEmail(config: {
  approved: boolean;
  apiKey: string;
  from: string;
  recipient: string;
  transport?: typeof fetch;
  clock?: () => Date;
}): JobHandler {
  if (
    !config.approved ||
    !config.apiKey ||
    /[\r\n]/.test(config.from) ||
    !config.from.includes('@') ||
    !/^\S+@\S+\.\S+$/.test(config.recipient)
  )
    throw new Error('Test email delivery is not approved/configured');
  return async (job, signal) => {
    const now = (config.clock ?? (() => new Date()))();
    if (now.getTime() - job.first_attempt_at.getTime() >= 86400000)
      throw new PermanentJobFailure('delivery_window_expired');
    const { subject, text } = job.payload;
    if (
      typeof subject !== 'string' ||
      subject.length > 200 ||
      /[\r\n]/.test(subject) ||
      typeof text !== 'string' ||
      text.length > 10000
    )
      throw new PermanentJobFailure('handler_missing');
    const response = await (config.transport ?? fetch)(
      'https://api.resend.com/emails',
      {
        method: 'POST',
        redirect: 'error',
        signal,
        headers: {
          Authorization: 'Bearer ' + config.apiKey,
          'Content-Type': 'application/json',
          'User-Agent': 'atelier-foundation/1',
          'Idempotency-Key': job.idempotency_key,
        },
        body: JSON.stringify({
          from: config.from,
          to: [config.recipient],
          subject,
          text,
        }),
      },
    );
    if (!response.ok) throw new Error('Email provider rejected request');
    const raw = new TextDecoder().decode(
      await boundedBytes(response.body, 32768, signal),
    );
    const result = JSON.parse(raw);
    if (typeof result.id !== 'string' || result.id.length > 200)
      throw new Error('Invalid email response');
    return result.id;
  };
}
