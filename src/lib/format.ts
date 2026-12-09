/** Hilfsfunktionen für Ausgabe und Sicherheit. */

const priceFormat = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });

/** 2400 → "24,00 €" */
export const formatPrice = (cents: number) => priceFormat.format(cents / 100);

export const formatDate = (d: Date) => dateFormat.format(d);

/** Maschinenlesbares Datum für <time datetime="…"> */
export const isoDate = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Text sicher in HTML einsetzen.
 * Inhalte aus der Datenbank IMMER hierdurch schicken – sonst könnte
 * jemand über einen News-Text Schadcode in die Seite einschleusen (XSS).
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Fließtext mit Leerzeilen → sichere <p>-Absätze */
export function paragraphs(text: string): string {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replaceAll('\n', '<br>')}</p>`)
    .join('');
}

/** Wert aus ?id=… in der Adresszeile */
export const queryParam = (name: string) => new URLSearchParams(location.search).get(name)?.trim() || null;
