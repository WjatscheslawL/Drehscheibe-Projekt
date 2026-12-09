/**
 * Türsteher für ALLE Adressen unter /api/admin/…
 *
 * Jede Anfrage muss ein gültiges Firebase-Login-Token mitbringen
 * (Header "Authorization: Bearer <token>"), und das Konto muss das
 * Admin-Merkmal haben (gesetzt mit `npm run admin -- freigeben <E-Mail>`).
 * Erst dann wird die eigentliche Funktion ausgeführt.
 */
import { requireEnv, HttpError, type AdminData, type Env } from '../../_lib/env.ts';
import { errorResponse } from '../../_lib/http.ts';
import { verifyFirebaseIdToken } from '../../_lib/firebase-auth.ts';

export const onRequest: PagesFunction<Env, string, AdminData> = async (ctx) => {
  try {
    requireEnv(ctx.env, 'FIREBASE_PROJECT_ID');
    const header = ctx.request.headers.get('Authorization') ?? '';
    const token = /^Bearer\s+(\S+)$/.exec(header)?.[1];
    if (!token) throw new HttpError(401, 'Nicht angemeldet.');

    const claims = await verifyFirebaseIdToken(token, ctx.env.FIREBASE_PROJECT_ID);
    if (claims.admin !== true) throw new HttpError(403, 'Kein Zugriff: Dieses Konto hat keine Admin-Rechte.');

    ctx.data.admin = { uid: claims.sub, email: claims.email ?? '' };
    return await ctx.next();
  } catch (err) {
    return errorResponse(err);
  }
};
