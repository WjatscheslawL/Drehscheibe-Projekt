/**
 * GET /api/admin/uebersicht
 * Kennzahlen aus Brevo: Abonnenten, neueste Anmeldungen, versendete Newsletter.
 * Teilausfälle (z. B. Kampagnenliste) verhindern nicht die übrigen Zahlen.
 */
import { requireEnv, type AdminData, type Env } from '../../_lib/env.ts';
import { brevo } from '../../_lib/brevo.ts';
import { errorResponse, json } from '../../_lib/http.ts';

interface BrevoList { totalSubscribers?: number; uniqueSubscribers?: number; totalBlacklisted?: number }
interface BrevoContacts { contacts?: { email: string; createdAt?: string; emailBlacklisted?: boolean }[] }
interface BrevoCampaigns {
  campaigns?: {
    id: number; name: string; subject?: string; sentDate?: string; status?: string;
    statistics?: { globalStats?: { sent?: number; delivered?: number; uniqueViews?: number; uniqueClicks?: number } };
  }[];
}

export const onRequestGet: PagesFunction<Env, string, AdminData> = async ({ env }) => {
  try {
    requireEnv(env, 'BREVO_API_KEY', 'BREVO_LIST_ID');
    const listId = encodeURIComponent(env.BREVO_LIST_ID);
    const [list, contacts, campaigns] = await Promise.allSettled([
      brevo<BrevoList>(env, `/contacts/lists/${listId}`),
      brevo<BrevoContacts>(env, `/contacts/lists/${listId}/contacts?limit=10&sort=desc`),
      brevo<BrevoCampaigns>(env, '/emailCampaigns?status=sent&limit=10&sort=desc&statistics=globalStats'),
    ]);
    // Ohne Abonnentenzahl ist die Übersicht wertlos → Fehler durchreichen
    if (list.status === 'rejected') throw list.reason;

    return json({
      subscribers: list.value.uniqueSubscribers ?? list.value.totalSubscribers ?? 0,
      blacklisted: list.value.totalBlacklisted ?? 0,
      recentSubscribers: contacts.status === 'fulfilled'
        ? (contacts.value.contacts ?? []).map((c) => ({ email: c.email, createdAt: c.createdAt ?? null, unsubscribed: Boolean(c.emailBlacklisted) }))
        : null,
      campaigns: campaigns.status === 'fulfilled'
        ? (campaigns.value.campaigns ?? []).map((c) => ({
            id: c.id,
            subject: c.subject ?? c.name,
            sentAt: c.sentDate ?? null,
            sent: c.statistics?.globalStats?.sent ?? c.statistics?.globalStats?.delivered ?? null,
            opened: c.statistics?.globalStats?.uniqueViews ?? null,
            clicked: c.statistics?.globalStats?.uniqueClicks ?? null,
          }))
        : null,
      dailyLimit: 300, // Brevo Free: 300 E-Mails pro Tag
    });
  } catch (err) {
    return errorResponse(err);
  }
};
