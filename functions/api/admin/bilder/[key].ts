/** DELETE /api/admin/bilder/<id>  – löscht ein hochgeladenes Bild */
import { HttpError, requireEnv, type AdminData, type Env } from '../../../_lib/env.ts';
import { errorResponse, json } from '../../../_lib/http.ts';
import { IMAGE_KEY_RE, kvKey } from '../../../_lib/images.ts';

export const onRequestDelete: PagesFunction<Env, 'key', AdminData> = async ({ env, params }) => {
  try {
    requireEnv(env, 'SPEICHER');
    const key = String(params.key);
    if (!IMAGE_KEY_RE.test(key)) throw new HttpError(400, 'Ungültiger Bildname.');
    await env.SPEICHER.delete(kvKey(key));
    return json({ deleted: key });
  } catch (err) {
    return errorResponse(err);
  }
};
