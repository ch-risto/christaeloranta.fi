export const contactEndpoint = 'https://api.web3forms.com/submit';
// Web3Forms intentionally uses a public browser access key, already published
// by the existing form. This is not a server credential or an abuse boundary.
export const contactAccessKey = 'b962d591-a929-4cc3-9adb-baf3c47419ae';
export const contactSubject = 'Yhteydenotto christaeloranta.fi-sivustolta';
export const contactRedirect = 'https://www.christaeloranta.fi/thank-you';

export type ContactValues = { name: string; email: string; message: string };
export type ContactErrors = Partial<Record<keyof ContactValues, string>>;
export const unconfirmedMessage =
  'Viestin lähettämistä ei voitu varmistaa. Tiedot säilyvät lomakkeella. Yritä hetken kuluttua uudelleen tai ota yhteyttä sähköpostilla.';

// Browser-side assistance only. The provider remains responsible for server
// validation/spam filtering until a separate same-origin sender is approved.
export function validateContact(values: ContactValues): ContactErrors {
  const errors: ContactErrors = {};
  if (
    !values.name.trim() ||
    values.name.length > 100 ||
    /[\r\n\x00]/.test(values.name)
  ) {
    errors.name = 'Kirjoita nimesi (enintään 100 merkkiä).';
  }
  if (
    values.email.length > 254 ||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(values.email)
  ) {
    errors.email = 'Kirjoita toimiva sähköpostiosoite (enintään 254 merkkiä).';
  }
  if (
    !values.message.trim() ||
    values.message.length > 5000 ||
    values.message.includes('\0')
  ) {
    errors.message = 'Kirjoita viestisi (enintään 5 000 merkkiä).';
  }
  return errors;
}

type SendResult = { ok: true } | { ok: false; message: string };

export async function sendContact(
  values: ContactValues,
  options: { fetcher?: typeof fetch; timeoutMs?: number } = {},
): Promise<SendResult> {
  if (Object.keys(validateContact(values)).length)
    return { ok: false, message: 'Tarkista lomakkeen tiedot.' };
  // Only these fields can reach the fixed provider. No arbitrary redirect,
  // recipient, URL or provider options are copied from submitted form data.
  const body = JSON.stringify({
    access_key: contactAccessKey,
    subject: contactSubject,
    name: values.name.trim(),
    email: values.email.trim(),
    message: values.message.trim(),
  });
  if (new TextEncoder().encode(body).byteLength > 32_768) {
    return {
      ok: false,
      message: 'Viesti on liian pitkä. Lyhennä viestiä ja yritä uudelleen.',
    };
  }

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const failure: SendResult = { ok: false, message: unconfirmedMessage };
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        reject(new Error('timeout'));
      }, options.timeoutMs ?? 10_000);
    });
    const operation = async (): Promise<SendResult> => {
      const response = await (options.fetcher ?? fetch)(contactEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        credentials: 'omit',
        referrerPolicy: 'strict-origin',
        redirect: 'error',
        signal: controller.signal,
        body,
      });
      if (
        !response.ok ||
        !response.headers.get('content-type')?.includes('application/json')
      ) {
        await response.body?.cancel();
        return failure;
      }
      const reader = response.body?.getReader();
      if (!reader) return failure;
      let bytes = 0;
      let text = '';
      const decoder = new TextDecoder();
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          bytes += chunk.value.byteLength;
          if (bytes > 32_768) {
            await reader.cancel();
            return failure;
          }
          text += decoder.decode(chunk.value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        reader.releaseLock();
      }
      const result: unknown = JSON.parse(text);
      return result !== null &&
        typeof result === 'object' &&
        'success' in result &&
        result.success === true
        ? { ok: true }
        : failure;
    };
    return await Promise.race([operation(), deadline]);
  } catch {
    // Provider responses may echo the message or address. Never log or display
    // raw response data, request data, or network exceptions.
    return failure;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
