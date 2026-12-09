/**
 * Datenzugriff für News und Produkte.
 *
 * Die Seiten rufen nur diese Funktionen auf und wissen nicht, ob die Daten
 * aus Firestore oder aus den Demo-Daten kommen. Dadurch lässt sich die
 * Datenquelle später austauschen, ohne die Seiten anzufassen.
 *
 * Jeder Datensatz wird beim Laden geprüft (normalize…). Ein fehlerhaft
 * gepflegtes Dokument wird übersprungen, statt die ganze Seite zu zerstören.
 */
import { getDb, isFirebaseConfigured } from './firebase';
import { demoProducts } from './demo-data';
import { getDemoNews } from './demo-store';
import type { NewsItem, Product, VesselShape } from './types';

const SHAPES: VesselShape[] = ['becher', 'schale', 'teller', 'vase', 'kanne'];

/* ---------- Prüfen & Normalisieren ---------- */

function toDate(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate(); // Firestore Timestamp
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v.trim() : fallback);

/** Erlaubt nur eigene Bilder (/bilder/…) oder https-Adressen – kein javascript: o. Ä. */
export function safeImageUrl(v: unknown): string | undefined {
  const url = str(v);
  if (/^\/bilder\/[A-Za-z0-9._-]+$/.test(url) || url.startsWith('https://')) return url;
  if (url.startsWith('data:image/')) return url; // nur Demo-Modus (Bilder im Browser)
  return undefined;
}

export function normalizeNews(id: string, raw: Record<string, unknown>): NewsItem | null {
  const title = str(raw.title);
  const publishedAt = toDate(raw.publishedAt);
  if (!title || !publishedAt) return null;
  return {
    id,
    title,
    excerpt: str(raw.excerpt),
    body: str(raw.body),
    publishedAt,
    published: raw.published === true,
    imageUrl: safeImageUrl(raw.imageUrl),
    imageAlt: str(raw.imageAlt),
  };
}

export function normalizeProduct(id: string, raw: Record<string, unknown>): Product | null {
  const name = str(raw.name);
  const price = raw.price;
  if (!name || typeof price !== 'number' || !Number.isInteger(price) || price < 0) return null;
  const shape = SHAPES.includes(raw.shape as VesselShape) ? (raw.shape as VesselShape) : 'becher';
  const glaze = /^#[0-9a-fA-F]{6}$/.test(str(raw.glaze)) ? str(raw.glaze) : '#8FB3A0';
  const details =
    raw.details && typeof raw.details === 'object'
      ? Object.fromEntries(
          Object.entries(raw.details as Record<string, unknown>).filter(
            ([, v]) => typeof v === 'string',
          ) as [string, string][],
        )
      : undefined;
  return {
    id,
    name,
    summary: str(raw.summary),
    description: str(raw.description),
    price,
    category: str(raw.category, 'Sonstiges') || 'Sonstiges',
    shape,
    glaze,
    imageUrl: safeImageUrl(raw.imageUrl),
    details,
    active: raw.active === true,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : 0,
  };
}

/** Im Demo-Modus kurz warten, damit Ladezustände sichtbar und testbar sind. */
const demoDelay = <T>(value: T) => new Promise<T>((r) => setTimeout(() => r(value), 250));

/* ---------- News ---------- */

/** Neueste veröffentlichte News, neueste zuerst. */
export async function getLatestNews(max = 3): Promise<NewsItem[]> {
  if (!isFirebaseConfigured) {
    const items = getDemoNews()
      .filter((n) => n.published)
      .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
    return demoDelay(items.slice(0, max));
  }
  const db = await getDb();
  const { collection, query, where, orderBy, limit, getDocs } = await import('firebase/firestore');
  // Benötigt den Index aus firestore.indexes.json (published + publishedAt).
  const snap = await getDocs(
    query(
      collection(db, 'news'),
      where('published', '==', true),
      orderBy('publishedAt', 'desc'),
      limit(max),
    ),
  );
  return snap.docs
    .map((d) => normalizeNews(d.id, d.data()))
    .filter((n): n is NewsItem => n !== null);
}

export async function getNewsById(id: string): Promise<NewsItem | null> {
  if (!isFirebaseConfigured) {
    return demoDelay(getDemoNews().find((n) => n.id === id && n.published) ?? null);
  }
  const db = await getDb();
  const { doc, getDoc } = await import('firebase/firestore');
  try {
    const snap = await getDoc(doc(db, 'news', id));
    if (!snap.exists()) return null;
    const item = normalizeNews(snap.id, snap.data());
    return item?.published ? item : null;
  } catch (err) {
    // Unveröffentlichte News sind durch die Regeln gesperrt → wie "nicht gefunden" behandeln.
    if ((err as { code?: string }).code === 'permission-denied') return null;
    throw err;
  }
}

/* ---------- Produkte ---------- */

const bySortOrder = (a: Product, b: Product) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'de');

/** Alle aktiven Produkte, sortiert nach sortOrder. */
export async function getProducts(): Promise<Product[]> {
  if (!isFirebaseConfigured) {
    return demoDelay(demoProducts.filter((p) => p.active).sort(bySortOrder));
  }
  const db = await getDb();
  const { collection, query, where, getDocs } = await import('firebase/firestore');
  const snap = await getDocs(query(collection(db, 'products'), where('active', '==', true)));
  return snap.docs
    .map((d) => normalizeProduct(d.id, d.data()))
    .filter((p): p is Product => p !== null)
    .sort(bySortOrder);
}

export async function getProductById(id: string): Promise<Product | null> {
  if (!isFirebaseConfigured) {
    return demoDelay(demoProducts.find((p) => p.id === id && p.active) ?? null);
  }
  const db = await getDb();
  const { doc, getDoc } = await import('firebase/firestore');
  try {
    const snap = await getDoc(doc(db, 'products', id));
    if (!snap.exists()) return null;
    const product = normalizeProduct(snap.id, snap.data());
    return product?.active ? product : null;
  } catch (err) {
    if ((err as { code?: string }).code === 'permission-denied') return null;
    throw err;
  }
}

/** Mehrere Produkte auf einmal (für den Warenkorb). Fehlende werden ausgelassen. */
export async function getProductsByIds(ids: string[]): Promise<Map<string, Product>> {
  const unique = [...new Set(ids)];
  const results = await Promise.all(unique.map((id) => getProductById(id)));
  const map = new Map<string, Product>();
  results.forEach((p) => p && map.set(p.id, p));
  return map;
}
