/**
 * Alles, was der Admin-Bereich mit Daten macht.
 *
 * - News lesen/anlegen/löschen → direkt in Firestore (geschützt durch firestore.rules)
 * - Bilder, Abonnenten, Newsletter → über /api/admin/… (Cloudflare Functions),
 *   weil dort der geheime Brevo-Schlüssel liegt.
 *
 * Im Demo-Modus wird alles im Browser simuliert (demo-store.ts).
 */
import { getCurrentUser, getIdToken, isCurrentUserAdmin, logout } from './auth';
import { getDb, isFirebaseConfigured } from './firebase';
import { demoProducts } from './demo-data';
import {
  addDemoCampaign, addDemoNews, deleteDemoNews, getDemoCampaigns, getDemoNews,
  getDemoSubscribers, setDemoNewsPublished,
} from './demo-store';
import { normalizeNews } from './data';
import type { AppUser, NewsItem } from './types';
import type { NewsletterDraft } from './newsletter-template';

export const isDemo = !isFirebaseConfigured;

/* ---------- Zugangsschutz (Protected Route) ---------- */

let guard: Promise<AppUser> | null = null;

/**
 * Am Anfang jeder Admin-Seite aufrufen.
 * - nicht angemeldet → Weiterleitung zur Admin-Anmeldung
 * - angemeldet ohne Admin-Rechte → Hinweis "Kein Zugriff"
 * - Admin → Seite wird sichtbar, Promise liefert den Nutzer
 *
 * Das schützt nur die Oberfläche. Die DATEN sind zusätzlich auf dem Server
 * geschützt (firestore.rules, functions/api/admin/_middleware.ts).
 */
export function requireAdmin(): Promise<AppUser> {
  guard ??= (async () => {
    const user = await getCurrentUser();
    if (!user) {
      location.replace(`/admin/login/?next=${encodeURIComponent(location.pathname + location.search)}`);
      return new Promise<AppUser>(() => {}); // Seite wird verlassen
    }
    if (!(await isCurrentUserAdmin())) {
      showGate('denied', user);
      return new Promise<AppUser>(() => {});
    }
    showGate('ok', user);
    return user;
  })();
  return guard;
}

function showGate(state: 'ok' | 'denied', user: AppUser) {
  document.body.dataset.adminState = state;
  document.querySelectorAll<HTMLElement>('[data-admin-name]').forEach((el) => (el.textContent = user.displayName || user.email));
  document.querySelectorAll<HTMLElement>('[data-admin-email]').forEach((el) => (el.textContent = user.email));
  document.querySelectorAll<HTMLButtonElement>('[data-admin-logout]').forEach((b) =>
    b.addEventListener('click', async () => {
      await logout();
      location.assign('/admin/login/');
    }),
  );
}

/* ---------- Server-Aufrufe ---------- */

export class AdminApiError extends Error {
  constructor(message: string, public status: number, public fields?: Record<string, string>) {
    super(message);
  }
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getIdToken();
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` } });
  } catch {
    throw new AdminApiError('Keine Verbindung zum Server. Prüfe deine Internetverbindung.', 0);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: string }).error
      ?? (res.status === 404 ? 'Server-Funktion nicht gefunden. Läuft die Seite über Cloudflare Pages bzw. `npm run dev:full`?' : `Fehler ${res.status}`);
    throw new AdminApiError(msg, res.status, (data as { fields?: Record<string, string> }).fields);
  }
  return data as T;
}

/* ---------- Kennzahlen ---------- */

export interface FirestoreStats { customers: number; newsPublished: number; newsDrafts: number; productsActive: number }

export async function getFirestoreStats(): Promise<FirestoreStats> {
  if (isDemo) {
    const news = getDemoNews();
    const users = Object.keys(JSON.parse(localStorage.getItem('ds-demo-users') ?? '{}')).filter((e) => !e.startsWith('admin@'));
    return {
      customers: users.length,
      newsPublished: news.filter((n) => n.published).length,
      newsDrafts: news.filter((n) => !n.published).length,
      productsActive: demoProducts.filter((p) => p.active).length,
    };
  }
  const db = await getDb();
  const { collection, query, where, getCountFromServer } = await import('firebase/firestore');
  // count() kostet nur 1 Lesezugriff pro 1.000 Dokumente
  const count = async (q: ReturnType<typeof query>) => (await getCountFromServer(q)).data().count;
  const [customers, newsPublished, newsDrafts, productsActive] = await Promise.all([
    count(query(collection(db, 'users'))),
    count(query(collection(db, 'news'), where('published', '==', true))),
    count(query(collection(db, 'news'), where('published', '==', false))),
    count(query(collection(db, 'products'), where('active', '==', true))),
  ]);
  return { customers, newsPublished, newsDrafts, productsActive };
}

export interface NewsletterOverview {
  subscribers: number;
  recentSubscribers: { email: string; createdAt: string | null; unsubscribed: boolean }[] | null;
  campaigns: { id: number; subject: string; sentAt: string | null; sent: number | null; opened: number | null; clicked: number | null }[] | null;
  dailyLimit: number;
}

export async function getNewsletterOverview(): Promise<NewsletterOverview> {
  if (isDemo) {
    const subs = getDemoSubscribers();
    return {
      subscribers: subs.length,
      recentSubscribers: subs.slice(0, 10).map((s) => ({ ...s, unsubscribed: false })),
      campaigns: getDemoCampaigns().map((c) => ({ id: c.id, subject: c.subject, sentAt: c.sentAt, sent: c.recipients, opened: null, clicked: null })),
      dailyLimit: 300,
    };
  }
  return api<NewsletterOverview>('/api/admin/uebersicht');
}

/* ---------- News ---------- */

export async function listAllNews(): Promise<NewsItem[]> {
  if (isDemo) return getDemoNews().sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const db = await getDb();
  const { collection, query, orderBy, limit, getDocs } = await import('firebase/firestore');
  const snap = await getDocs(query(collection(db, 'news'), orderBy('publishedAt', 'desc'), limit(200)));
  return snap.docs.map((d) => normalizeNews(d.id, d.data())).filter((n): n is NewsItem => n !== null);
}

/** "Neuer Ofengang: Seladon!" → "neuer-ofengang-seladon-k3x9" (lesbare, eindeutige Adresse) */
export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 60).replace(/-+$/, '');
  return `${base || 'artikel'}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface NewsInput {
  title: string;
  excerpt: string;
  body: string;
  publishedAt: Date;
  published: boolean;
  image?: Blob | null;
  imageAlt?: string;
}

export const NEWS_LIMITS = { title: 150, excerpt: 300, body: 20000, imageAlt: 200 } as const;

export function validateNews(input: NewsInput): Record<string, string> {
  const e: Record<string, string> = {};
  if (!input.title.trim()) e.title = 'Bitte gib einen Titel ein.';
  else if (input.title.trim().length > NEWS_LIMITS.title) e.title = `Höchstens ${NEWS_LIMITS.title} Zeichen.`;
  if (input.excerpt.trim().length > NEWS_LIMITS.excerpt) e.excerpt = `Höchstens ${NEWS_LIMITS.excerpt} Zeichen.`;
  if (!input.body.trim()) e.body = 'Bitte schreib einen Text.';
  else if (input.body.length > NEWS_LIMITS.body) e.body = 'Der Text ist zu lang.';
  if (Number.isNaN(input.publishedAt.getTime())) e.publishedAt = 'Bitte gib ein gültiges Datum ein.';
  if (input.image && !input.imageAlt?.trim()) e.imageAlt = 'Bitte beschreibe kurz, was auf dem Bild zu sehen ist.';
  return e;
}

async function uploadImage(blob: Blob): Promise<string> {
  if (isDemo) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
      r.readAsDataURL(blob);
    });
  }
  const { url } = await api<{ url: string }>('/api/admin/bilder', { method: 'POST', body: blob, headers: { 'Content-Type': blob.type } });
  return url;
}

async function deleteImage(url: string | undefined) {
  if (isDemo || !url?.startsWith('/bilder/')) return;
  const key = url.slice('/bilder/'.length);
  await api(`/api/admin/bilder/${encodeURIComponent(key)}`, { method: 'DELETE' }).catch((err) =>
    console.warn('[admin] Bild konnte nicht gelöscht werden', err),
  );
}

/**
 * Legt einen Artikel an. Reihenfolge: erst Bild hochladen, dann Artikel speichern.
 * Scheitert das Speichern, wird das Bild wieder gelöscht (keine Datenleichen).
 */
export async function createNews(input: NewsInput, onStep?: (step: string) => void): Promise<string> {
  const errors = validateNews(input);
  if (Object.keys(errors).length) throw new AdminApiError('Bitte die markierten Felder prüfen.', 400, errors);
  const user = await requireAdmin();
  const id = slugify(input.title);

  let imageUrl: string | undefined;
  if (input.image) {
    onStep?.('Bild wird hochgeladen …');
    imageUrl = await uploadImage(input.image);
  }
  onStep?.('Artikel wird gespeichert …');
  const base = {
    title: input.title.trim(),
    excerpt: input.excerpt.trim(),
    body: input.body.trim(),
    published: input.published,
    ...(imageUrl ? { imageUrl, imageAlt: (input.imageAlt ?? '').trim() } : {}),
  };
  try {
    if (isDemo) {
      addDemoNews({ id, ...base, publishedAt: input.publishedAt });
    } else {
      const db = await getDb();
      const { doc, setDoc, Timestamp, serverTimestamp } = await import('firebase/firestore');
      await setDoc(doc(db, 'news', id), {
        ...base,
        publishedAt: Timestamp.fromDate(input.publishedAt),
        createdAt: serverTimestamp(),
        createdBy: user.uid,
      });
    }
  } catch (err) {
    await deleteImage(imageUrl);
    throw err;
  }
  return id;
}

export async function deleteNews(item: NewsItem): Promise<void> {
  if (isDemo) {
    deleteDemoNews(item.id);
    return;
  }
  const db = await getDb();
  const { doc, deleteDoc } = await import('firebase/firestore');
  await deleteDoc(doc(db, 'news', item.id));
  await deleteImage(item.imageUrl);
}

export async function setNewsPublished(id: string, published: boolean): Promise<void> {
  if (isDemo) {
    setDemoNewsPublished(id, published);
    return;
  }
  const db = await getDb();
  const { doc, updateDoc } = await import('firebase/firestore');
  await updateDoc(doc(db, 'news', id), { published });
}

/* ---------- Bilder im Browser verkleinern ---------- */

export const MAX_IMAGE_INPUT = 15 * 1024 * 1024;

/**
 * Verkleinert ein Foto auf höchstens 1600 px Breite und speichert es als WebP
 * (Fallback JPEG). Aus 6 MB Handyfoto werden so meist 150–300 KB.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Bitte ein JPEG-, PNG- oder WebP-Bild wählen.');
  if (file.size > MAX_IMAGE_INPUT) throw new Error('Das Bild ist größer als 15 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Das Bild konnte nicht gelesen werden.');
  });
  const scale = Math.min(1, 1600 / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const toBlob = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.82));
  const webp = await toBlob('image/webp');
  const blob = webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg');
  if (!blob) throw new Error('Das Bild konnte nicht umgewandelt werden.');
  if (blob.size > 3 * 1024 * 1024) throw new Error('Das Bild ist auch verkleinert noch zu groß.');
  return blob;
}

/* ---------- Newsletter ---------- */

export async function sendTestNewsletter(draft: NewsletterDraft): Promise<string> {
  if (isDemo) {
    await new Promise((r) => setTimeout(r, 500));
    return (await getCurrentUser())?.email ?? 'admin@beispiel.de';
  }
  const { sentTo } = await api<{ sentTo: string }>('/api/admin/newsletter/test', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ draft }),
  });
  return sentTo;
}

export async function sendNewsletter(draft: NewsletterDraft, requestId: string, recipients: number): Promise<number> {
  if (isDemo) {
    await new Promise((r) => setTimeout(r, 700));
    const id = Date.now();
    addDemoCampaign({ id, subject: draft.subject, sentAt: new Date().toISOString(), recipients });
    return id;
  }
  const { campaignId } = await api<{ campaignId: number }>('/api/admin/newsletter/senden', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ draft, requestId, confirm: true }),
  });
  return campaignId;
}
