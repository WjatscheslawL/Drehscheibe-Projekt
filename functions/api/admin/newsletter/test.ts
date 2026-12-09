/**
 * POST /api/admin/newsletter/test   Body: { draft }
 * Schickt eine Testmail – immer NUR an die E-Mail-Adresse des angemeldeten Admins.
 */
import { HttpError, requireEnv, type AdminData, type Env } from '../../../_lib/env.ts';
import { brevo } from '../../../_lib/brevo.ts';
import { errorResponse, json, readJson } from '../../../_lib/http.ts';
import { cleanDraft, renderNewsletterHtml, validateDraft, type NewsletterDraft } from '../../../../src/lib/newsletter-template.ts';

export const onRequestPost: PagesFunction<Env, string, AdminData> = async ({ env, request, data }) => {
  try {
    requireEnv(env, 'BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME');
    const { draft } = await readJson<{ draft?: Partial<NewsletterDraft> }>(request);
    const errors = validateDraft(draft ?? {});
    if (Object.keys(errors).length) return json({ error: 'Bitte die markierten Felder prüfen.', fields: errors }, 400);
    if (!data.admin.email) throw new HttpError(400, 'Dein Konto hat keine E-Mail-Adresse.');

    const clean = cleanDraft(draft!);
    await brevo(env, '/smtp/email', {
      method: 'POST',
      body: {
        sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
        to: [{ email: data.admin.email }],
        subject: `[Test] ${clean.subject}`,
        htmlContent: renderNewsletterHtml(clean, 'test'),
      },
    });
    return json({ sentTo: data.admin.email });
  } catch (err) {
    return errorResponse(err);
  }
};
