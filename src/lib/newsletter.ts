/**
 * Newsletter-Anmeldung über ein Brevo-Formular (Double-Opt-In).
 *
 * Warum kein API-Key? Ein API-Schlüssel im Browser wäre für jeden sichtbar.
 * Stattdessen senden wir an die öffentliche Formular-Adresse, die Brevo für
 * jedes Anmeldeformular erzeugt. Brevo verschickt danach die Bestätigungsmail;
 * erst nach dem Klick darauf ist jemand wirklich angemeldet (DSGVO).
 *
 * Einrichtung: siehe docs/EINRICHTUNG.md, Abschnitt "Brevo".
 */
import { validateEmail } from './auth';
import { addDemoSubscriber } from './demo-store';

const ACTION = import.meta.env.PUBLIC_BREVO_FORM_ACTION ?? '';
export const isNewsletterConfigured = /^https:\/\/[a-z0-9.-]+\.sibforms\.com\/serve\//i.test(ACTION);

export interface NewsletterInput {
  email: string;
  consent: boolean;
  /** Honeypot-Feld: Menschen sehen es nicht. Ist es ausgefüllt, war es ein Bot. */
  trap: string;
}

export function validateNewsletter(input: NewsletterInput): Record<string, string> {
  const errors: Record<string, string> = {};
  const emailError = validateEmail(input.email);
  if (emailError) errors.email = emailError;
  if (!input.consent) errors.consent = 'Bitte bestätige, dass du den Newsletter erhalten möchtest.';
  return errors;
}

export async function subscribe(input: NewsletterInput): Promise<void> {
  if (input.trap) return; // Bot: stillschweigend ignorieren
  if (!isNewsletterConfigured) {
    await new Promise((r) => setTimeout(r, 400)); // Demo: im Browser merken, damit der Admin-Bereich zählt
    addDemoSubscriber(input.email.trim().toLowerCase());
    return;
  }
  const body = new FormData();
  body.set('EMAIL', input.email.trim());
  body.set('OPT_IN', '1');
  body.set('email_address_check', ''); // Brevos eigenes Honeypot-Feld
  body.set('locale', 'de');
  body.set('html_type', 'simple');
  // "no-cors": Brevo erlaubt keine Antwort an fremde Seiten. Die Anfrage kommt
  // trotzdem an; Netzwerkfehler (offline) werden weiterhin erkannt.
  await fetch(ACTION, { method: 'POST', body, mode: 'no-cors' });
}
