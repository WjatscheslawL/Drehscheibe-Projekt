/**
 * Newsletter: Prüfung und HTML-Vorlage.
 *
 * Diese Datei wird an ZWEI Stellen benutzt:
 *  - im Admin-Bereich (Browser) für die Vorschau
 *  - in functions/ (Server) für den echten Versand
 * So sieht die Vorschau garantiert genauso aus wie die verschickte E-Mail.
 *
 * Keine Browser-Funktionen verwenden (kein window/document)!
 */
import { site } from '../config/site.ts';

export interface NewsletterDraft {
  subject: string;
  /** Vorschautext, den viele Postfächer neben dem Betreff zeigen */
  preheader: string;
  heading: string;
  /** Fließtext, Absätze durch Leerzeile getrennt. Kein HTML. */
  body: string;
  buttonLabel: string;
  buttonUrl: string;
}

export const LIMITS = { subject: 150, preheader: 200, heading: 150, body: 20000, buttonLabel: 40 } as const;

/** Prüft einen Entwurf. Gibt Fehlermeldungen je Feld zurück (leer = alles gut). */
export function validateDraft(d: Partial<NewsletterDraft>): Record<string, string> {
  const e: Record<string, string> = {};
  const len = (v: unknown) => (typeof v === 'string' ? v.trim().length : 0);
  if (!len(d.subject)) e.subject = 'Bitte gib einen Betreff ein.';
  else if (len(d.subject) > LIMITS.subject) e.subject = `Der Betreff darf höchstens ${LIMITS.subject} Zeichen haben.`;
  if (len(d.preheader) > LIMITS.preheader) e.preheader = `Höchstens ${LIMITS.preheader} Zeichen.`;
  if (!len(d.heading)) e.heading = 'Bitte gib eine Überschrift ein.';
  else if (len(d.heading) > LIMITS.heading) e.heading = `Höchstens ${LIMITS.heading} Zeichen.`;
  if (!len(d.body)) e.body = 'Bitte schreib einen Text.';
  else if (len(d.body) > LIMITS.body) e.body = `Der Text ist zu lang (höchstens ${LIMITS.body} Zeichen).`;
  const hasLabel = len(d.buttonLabel) > 0;
  const hasUrl = len(d.buttonUrl) > 0;
  if (hasLabel && len(d.buttonLabel) > LIMITS.buttonLabel) e.buttonLabel = `Höchstens ${LIMITS.buttonLabel} Zeichen.`;
  if (hasLabel !== hasUrl) e[hasLabel ? 'buttonUrl' : 'buttonLabel'] = 'Für einen Button braucht es Beschriftung und Link.';
  if (hasUrl && !/^https:\/\/[^\s<>"]+$/.test(String(d.buttonUrl).trim())) e.buttonUrl = 'Der Link muss mit https:// beginnen.';
  return e;
}

/** Entwurf säubern (Leerzeichen, Längen) – auf dem Server vor dem Versand. */
export function cleanDraft(d: Partial<NewsletterDraft>): NewsletterDraft {
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  return {
    subject: s(d.subject, LIMITS.subject),
    preheader: s(d.preheader, LIMITS.preheader),
    heading: s(d.heading, LIMITS.heading),
    body: s(d.body, LIMITS.body),
    buttonLabel: s(d.buttonLabel, LIMITS.buttonLabel),
    buttonUrl: s(d.buttonUrl, 2000),
  };
}

const esc = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

/**
 * Fertiges E-Mail-HTML (Tabellen-Layout, Inline-Styles – so verlangen es E-Mail-Programme).
 *
 * mode:
 *  - "campaign": echter Versand über Brevo; {{ unsubscribe }} ersetzt Brevo durch den persönlichen Abmeldelink
 *  - "test" / "preview": Abmeldelink zeigt auf die Website (Platzhalter gibt es hier nicht)
 */
export function renderNewsletterHtml(raw: NewsletterDraft, mode: 'campaign' | 'test' | 'preview'): string {
  const d = cleanDraft(raw);
  const c = { ink: '#1F2A2E', muted: '#56656B', cobalt: '#2A4D9B', paper: '#EEF1EE', line: '#CBD5D0' };
  const paragraphs = d.body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 16px;font:17px/1.6 Georgia,'Times New Roman',serif;color:${c.ink};">${esc(p).replaceAll('\n', '<br>')}</p>`)
    .join('');
  const button = d.buttonLabel && d.buttonUrl
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 8px;"><tr><td style="border-radius:999px;background:${c.cobalt};">
        <a href="${esc(d.buttonUrl)}" style="display:inline-block;padding:14px 26px;font:600 16px Arial,Helvetica,sans-serif;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(d.buttonLabel)}</a>
      </td></tr></table>`
    : '';
  const unsubscribe = mode === 'campaign' ? '{{ unsubscribe }}' : `${site.url}/#newsletter`;
  const testNote = mode === 'test'
    ? `<p style="margin:0 0 12px;padding:10px 12px;background:#FFF4CC;font:14px Arial,sans-serif;color:${c.ink};">Testversand – diese E-Mail ging nur an dich. Der Abmeldelink funktioniert erst im echten Versand.</p>`
    : '';

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.subject)}</title></head>
<body style="margin:0;padding:0;background:${c.paper};">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(d.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.paper};"><tr><td align="center" style="padding:24px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;">
    <tr><td style="padding:28px 32px 0;">
      ${testNote}
      <p style="margin:0;font:700 20px Arial,Helvetica,sans-serif;color:${c.cobalt};letter-spacing:-0.3px;">${esc(site.name)}</p>
      <p style="margin:2px 0 0;font:13px Arial,Helvetica,sans-serif;color:${c.muted};">${esc(site.tagline)}</p>
    </td></tr>
    <tr><td style="padding:28px 32px 12px;">
      <h1 style="margin:0 0 20px;font:700 28px/1.15 Arial,Helvetica,sans-serif;color:${c.ink};letter-spacing:-0.5px;">${esc(d.heading)}</h1>
      ${paragraphs}
      ${button}
    </td></tr>
    <tr><td style="padding:20px 32px 28px;border-top:1px solid ${c.line};font:13px/1.5 Arial,Helvetica,sans-serif;color:${c.muted};">
      ${esc(site.name)} – ${esc(site.tagline)}, ${esc(site.contact.street)}, ${esc(site.contact.city)}<br>
      <a href="${esc(site.url)}/impressum/" style="color:${c.muted};">Impressum</a> ·
      <a href="${esc(site.url)}/datenschutz/" style="color:${c.muted};">Datenschutz</a> ·
      <a href="${esc(unsubscribe)}" style="color:${c.muted};">Newsletter abbestellen</a>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
