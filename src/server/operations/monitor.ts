/** PII-free success signal only. The independent service detects missing signals. */
export async function reportHealthyRun(
  healthy: boolean,
  config: { approved: boolean; url: string },
  transport: typeof fetch = fetch,
) {
  if (!config.approved || !healthy) return;
  let url: URL;
  try {
    url = new URL(config.url);
  } catch {
    throw new Error('Invalid monitor configuration');
  }
  if (
    url.origin !== 'https://hc-ping.com' ||
    !/^\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(
      url.pathname,
    ) ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  )
    throw new Error('Invalid monitor configuration');
  let response: Response;
  try {
    response = await transport(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new Error('Monitor signal unavailable');
  }
  void response.body?.cancel().catch(() => {});
  if (!response.ok) throw new Error('Monitor signal unavailable');
}
