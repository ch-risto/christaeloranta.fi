import type { SupabaseClient } from '@supabase/supabase-js';
import type { Pool } from 'pg';
import { privateHeaders, withResource } from '../auth/access.ts';
import { AccessDenied } from '../auth/managed.ts';

export function mediaStore(
  client: SupabaseClient,
  privateBucket: string,
  publicBucket: string,
) {
  if (
    privateBucket === publicBucket ||
    ![privateBucket, publicBucket].every((n) => /^[a-z0-9-]{1,63}$/.test(n))
  )
    throw new Error('Distinct private/public buckets required');
  const valid = (key: string, visibility: 'private' | 'public') => {
    const pattern =
      visibility === 'private'
        ? /^private\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/
        : /^public\/[a-f0-9-]{36}\.webp$/;
    if (!pattern.test(key)) throw new AccessDenied();
  };
  return {
    async putPrivate(key: string, bytes: Uint8Array) {
      valid(key, 'private');
      const { error } = await client.storage
        .from(privateBucket)
        .upload(key, bytes, {
          contentType: 'image/webp',
          upsert: false,
          cacheControl: '0',
        });
      if (error) throw new Error('Private media upload failed');
    },
    async getPrivate(key: string) {
      valid(key, 'private');
      const { data, error } = await client.storage
        .from(privateBucket)
        .download(key);
      if (error || !data || data.size > 3000000)
        throw new Error('Private media unavailable');
      return data;
    },
    async getPublic(key: string) {
      valid(key, 'public');
      const { data, error } = await client.storage
        .from(publicBucket)
        .download(key);
      if (error || !data || data.size > 3000000)
        throw new Error('Public media unavailable');
      return data;
    },
  };
}
export async function privateMedia(
  pool: Pool,
  store: ReturnType<typeof mediaStore>,
  session: string,
  resourceId: string,
  assetId: string,
) {
  const asset = await withResource(
    pool,
    session,
    resourceId,
    'read',
    async (db) =>
      (
        await db.query(
          "SELECT object_key,sha256,byte_size FROM atelier.media_assets WHERE id=$1 AND visibility='private'",
          [assetId],
        )
      ).rows[0],
  );
  if (!asset) throw new AccessDenied();
  const blob = await store.getPrivate(asset.object_key);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  if (
    bytes.byteLength !== asset.byte_size ||
    Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('') !==
      asset.sha256
  )
    throw new Error('Private media integrity mismatch');
  return new Response(bytes, {
    headers: {
      ...privateHeaders,
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
