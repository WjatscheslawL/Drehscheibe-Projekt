/**
 * POST /api/admin/newsletter/senden   Body: { draft, requestId, confirm: true }
 *
 * Legt in Brevo eine Kampagne für die Abonnenten-Liste an und verschickt sie sofort.
 * Schutz vor doppeltem Versand: Jede Anfrage trägt eine zufällige requestId;
 * dieselbe ID wird 24 Stunden lang kein zweites Mal angenommen.
 */
import { HttpError, requireEnv, type AdminData, type Env } from '../../../_lib/env.ts';
import { brevo } from '../../../_lib/brevo.ts';
import { errorResponse, json, readJson } from '../../../_lib/http.ts';
import { cleanDraft, renderNewsletterHtml, validateDraft, type NewsletterDraft } from '../../../../src/lib/newsletter-template.ts';

export const onRequestPost: PagesFunction<Env, string, AdminData> = async ({ env, request, data }) => {
  try {
    requireEnv(env, 'BREVO_API_KEY', 'BREVO_LIST_ID', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME', 'SPEICHER');
    const body = await readJson<{ draft?: Partial<NewsletterDraft>; requestId?: string; confirm?: boolean }>(request);
    if (body.confirm !== true) throw new HttpError(400, 'Versand nicht bestätigt.');
    if (!body.requestId || !/^[A-Za-z0-9-]{16,64}$/.test(body.requestId)) throw new HttpError(400, 'Ungültige Anfrage-ID.');
    const errors = validateDraft(body.draft ?? {});
    if (Object.keys(errors).length) return json({ error: 'Bitte die markierten Felder prüfen.', fields: errors }, 400);

    const lockKey = `versand:${body.requestId}`;
    if (await env.SPEICHER.get(lockKey)) throw new HttpError(409, 'Dieser Newsletter wurde bereits verschickt.');
    await env.SPEICHER.put(lockKey, data.admin.uid, { expirationTtl: 86400 });

    const draft = cleanDraft(body.draft!);
    const date = new Date().toLocaleDateString('de-DE');
    let created: { id: number };
    try {
      created = await brevo<{ id: number }>(env, '/emailCampaigns', {
      method: 'POST',
      body: {
        name: `${draft.subject} (${date})`,
        subject: draft.subject,
        previewText: draft.preheader || undefined,
        sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
        type: 'classic',
        htmlContent: renderNewsletterHtml(draft, 'campaign'),
        recipients: { listIds: [Number(env.BREVO_LIST_ID)] },
      },
      });
    } catch (err) {
      await env.SPEICHER.delete(lockKey); // nichts angelegt → erneuter Versuch erlaubt
      throw err;
    }
    try {
      await brevo(env, `/emailCampaigns/${created.id}/sendNow`, { method: 'POST' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new HttpError(502, `Kampagne wurde angelegt (Nr. ${created.id}), aber nicht verschickt: ${msg}. Du kannst sie in Brevo prüfen und dort versenden.`);
    }
    return json({ campaignId: created.id });
  } catch (err) {
    return errorResponse(err);
  }
};
