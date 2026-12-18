import { boundedBytes } from '../http/body.ts';

export interface ImageBinding {
  info(
    stream: ReadableStream<Uint8Array>,
  ): Promise<{ width: number; height: number; format: string }>;
  input(stream: ReadableStream<Uint8Array>): {
    transform(options: { width: number; height: number; fit: 'scale-down' }): {
      output(options: {
        format: 'image/webp';
        quality: number;
        anim: false;
      }): Promise<{ image(): ReadableStream<Uint8Array> }>;
    };
  };
}
const stream = (bytes: Uint8Array) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
export function rasterType(bytes: Uint8Array) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'image/jpeg';
  if (
    bytes.length > 24 &&
    [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)
  )
    return 'image/png';
  if (
    bytes.length > 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  )
    return 'image/webp';
  throw new Error(
    'Only JPEG, PNG and WebP are supported; convert HEIC before upload',
  );
}
export function assertCleanWebp(bytes: Uint8Array) {
  if (rasterType(bytes) !== 'image/webp' || bytes.length < 20)
    throw new Error('Invalid transformed image');
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (data.getUint32(4, true) !== bytes.length - 8)
    throw new Error('Invalid transformed image');
  let offset = 12,
    count = 0,
    pixels = false;
  while (offset < bytes.length) {
    if (offset + 8 > bytes.length || ++count > 10000)
      throw new Error('Invalid image container');
    const tag = new TextDecoder().decode(bytes.slice(offset, offset + 4));
    if (!['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ICCP'].includes(tag))
      throw new Error('Image retains metadata or animation');
    if (tag === 'VP8 ' || tag === 'VP8L') pixels = true;
    const size = data.getUint32(offset + 4, true);
    offset += 8 + size + (size % 2);
    if (offset > bytes.length) throw new Error('Invalid image container');
  }
  if (!pixels) throw new Error('Image has no raster data');
}
/** Limits are technical configuration; verify hosted decoder and real phone files separately. */
export async function normalizeImage(
  file: File,
  images: ImageBinding,
  signal: AbortSignal = AbortSignal.timeout(10000),
) {
  if (file.size === 0 || file.size > 8000000)
    throw new Error('Image size limit');
  const bytes = await boundedBytes(file.stream(), 8000000, signal);
  const mime = rasterType(bytes);
  if (file.type && file.type !== mime)
    throw new Error('Image content type mismatch');
  const info = await images.info(stream(bytes));
  if (
    !Number.isSafeInteger(info.width) ||
    !Number.isSafeInteger(info.height) ||
    info.width < 1 ||
    info.height < 1 ||
    info.width > 12000 ||
    info.height > 12000 ||
    info.width * info.height > 24000000
  )
    throw new Error('Image pixel limit');
  const output = await images
    .input(stream(bytes))
    .transform({ width: 1600, height: 1600, fit: 'scale-down' })
    .output({ format: 'image/webp', quality: 85, anim: false });
  const cleaned = await boundedBytes(output.image(), 3000000, signal);
  assertCleanWebp(cleaned);
  const final = await images.info(stream(cleaned));
  if (
    final.width > 1600 ||
    final.height > 1600 ||
    final.width < 1 ||
    final.height < 1
  )
    throw new Error('Invalid transformed dimensions');
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', cleaned));
  return {
    bytes: cleaned,
    width: final.width,
    height: final.height,
    sha256: Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join(''),
  };
}
export async function multipartImage(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;'))
    throw new Error('Multipart image required');
  const bytes = await boundedBytes(request.body, 8100000);
  const form = await new Request('https://upload.fixture.invalid', {
    method: 'POST',
    headers: { 'content-type': request.headers.get('content-type')! },
    body: bytes,
  }).formData();
  const values = Array.from(form.entries());
  if (
    values.length !== 1 ||
    values[0][0] !== 'image' ||
    !(values[0][1] instanceof File)
  )
    throw new Error('One image required');
  return values[0][1];
}
