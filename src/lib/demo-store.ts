/**
 * Demo-Modus: Speicher für alles, was der Admin-Bereich verändert.
 *
 * Ohne Firebase/Brevo wird hier im Browser (localStorage) gespeichert:
 *  - selbst angelegte und gelöschte News (über die Beispieldaten gelegt)
 *  - Newsletter-Anmeldungen von der öffentlichen Seite
 *  - "versendete" Newsletter
 *
 * So lässt sich der komplette Ablauf ohne jede Einrichtung ausprobieren.
 * Im echten Betrieb wird diese Datei nicht verwendet.
 */
import { demoNews } from './demo-data';
import type { NewsItem } from './types';

const NEWS_KEY = 'ds-demo-news';
const SUBS_KEY = 'ds-demo-subscribers';
const CAMPAIGNS_KEY = 'ds-demo-campaigns';

interface StoredNews { created: (Omit<NewsItem, 'publishedAt'> & { publishedAt: string })[]; deleted: string[]; published: Record<string, boolean> }

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error('Der Speicher im Browser ist voll. Lösche einige Demo-Artikel mit Bild.');
  }
}

const emptyNews = (): StoredNews => ({ created: [], deleted: [], published: {} });

/* ---------- News ---------- */

export function getDemoNews(): NewsItem[] {
  if (typeof localStorage === 'undefined') return demoNews;
  const s = read<StoredNews>(NEWS_KEY, emptyNews());
  const created = s.created.map((n) => ({ ...n, publishedAt: new Date(n.publishedAt) }));
  return [...created, ...demoNews]
    .filter((n) => !s.deleted.includes(n.id))
    .map((n) => (n.id in s.published ? { ...n, published: s.published[n.id] } : n));
}

export function addDemoNews(item: NewsItem) {
  const s = read<StoredNews>(NEWS_KEY, emptyNews());
  s.created.unshift({ ...item, publishedAt: item.publishedAt.toISOString() });
  write(NEWS_KEY, s);
}

export function deleteDemoNews(id: string) {
  const s = read<StoredNews>(NEWS_KEY, emptyNews());
  s.created = s.created.filter((n) => n.id !== id);
  if (demoNews.some((n) => n.id === id)) s.deleted.push(id);
  write(NEWS_KEY, s);
}

export function setDemoNewsPublished(id: string, published: boolean) {
  const s = read<StoredNews>(NEWS_KEY, emptyNews());
  s.published[id] = published;
  write(NEWS_KEY, s);
}

/* ---------- Newsletter ---------- */

export interface DemoSubscriber { email: string; createdAt: string }
export interface DemoCampaign { id: number; subject: string; sentAt: string; recipients: number }

export function addDemoSubscriber(email: string) {
  const subs = read<DemoSubscriber[]>(SUBS_KEY, []);
  if (!subs.some((s) => s.email === email)) subs.unshift({ email, createdAt: new Date().toISOString() });
  write(SUBS_KEY, subs);
}
export const getDemoSubscribers = () => read<DemoSubscriber[]>(SUBS_KEY, []);

export function addDemoCampaign(c: DemoCampaign) {
  write(CAMPAIGNS_KEY, [c, ...read<DemoCampaign[]>(CAMPAIGNS_KEY, [])].slice(0, 20));
}
export const getDemoCampaigns = () => read<DemoCampaign[]>(CAMPAIGNS_KEY, []);
