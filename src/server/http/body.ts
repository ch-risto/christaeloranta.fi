export async function boundedBytes(
  stream: ReadableStream<Uint8Array> | null,
  limit: number,
  signal: AbortSignal = AbortSignal.timeout(5000),
) {
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 10485760)
    throw new Error('Invalid body limit');
  if (!stream) return new Uint8Array();
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let aborted: () => void = () => {};
  const cancellation = new Promise<never>((_, reject) => {
    aborted = () => reject(new Error('Body read aborted'));
    if (signal.aborted) aborted();
    else signal.addEventListener('abort', aborted, { once: true });
  });
  try {
    while (true) {
      const { value, done } = await Promise.race([reader.read(), cancellation]);
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error('Body too large');
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } finally {
    signal.removeEventListener('abort', aborted);
    void reader.cancel().catch(() => {});
  }
}
