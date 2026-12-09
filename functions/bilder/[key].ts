/**
 * GET /bilder/<id>  – liefert ein hochgeladenes Bild öffentlich aus.
 * Bilder ändern sich nie (neue Datei = neuer Name), daher dürfen Browser und
 * Cloudflare sie ein Jahr lang zwischenspeichern. Das spart KV-Lesezugriffe.
 */
import type { Env } from '../_lib/env.ts';
import { IMAGE_KEY_RE, kvKey } from '../_lib/images.ts';

export const onRequestGet: PagesFunction<Env, 'key'> = async ({ env, params, request, waitUntil }) => {
  const key = String(params.key);
  if (!IMAGE_KEY_RE.test(key) || !env.SPEICHER) return new Response('Nicht gefunden', { status: 404 });

  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const hit = await cache?.match(request);
  if (hit) return hit;

  const { value, metadata } = await env.SPEICHER.getWithMetadata<{ contentType?: string }>(kvKey(key), { type: 'arrayBuffer', cacheTtl: 86400 });
  if (!value) return new Response('Nicht gefunden', { status: 404, headers: { 'Cache-Control': 'no-store' } });

  const response = new Response(value, {
    headers: {
      'Content-Type': metadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  });
  if (cache) waitUntil(cache.put(request, response.clone()));
  return response;
};
