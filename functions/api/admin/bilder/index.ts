/**
 * POST /api/admin/bilder   Body: die Bilddatei (WebP, JPEG oder PNG), max. 3 MB
 * Antwort: { url: "/bilder/<id>.webp" }
 */
import { HttpError, requireEnv, type AdminData, type Env } from '../../../_lib/env.ts';
import { errorResponse, json } from '../../../_lib/http.ts';
import { MAX_IMAGE_BYTES, kvKey, sniffImage } from '../../../_lib/images.ts';

export const onRequestPost: PagesFunction<Env, string, AdminData> = async ({ env, request, data }) => {
  try {
    requireEnv(env, 'SPEICHER');
    const declared = Number(request.headers.get('Content-Length') ?? 0);
    if (declared > MAX_IMAGE_BYTES) throw new HttpError(413, 'Das Bild ist zu groß (höchstens 3 MB).');
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length) throw new HttpError(400, 'Es wurde kein Bild gesendet.');
    if (bytes.length > MAX_IMAGE_BYTES) throw new HttpError(413, 'Das Bild ist zu groß (höchstens 3 MB).');
    const kind = sniffImage(bytes);
    if (!kind) throw new HttpError(415, 'Nur WebP-, JPEG- oder PNG-Bilder sind erlaubt.');

    const key = `${crypto.randomUUID()}.${kind.ext}`;
    await env.SPEICHER.put(kvKey(key), bytes, {
      metadata: { contentType: kind.type, uploadedBy: data.admin.uid, uploadedAt: new Date().toISOString() },
    });
    return json({ url: `/bilder/${key}` }, 201);
  } catch (err) {
    return errorResponse(err);
  }
};
