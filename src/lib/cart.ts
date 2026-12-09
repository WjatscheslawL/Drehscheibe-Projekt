/**
 * Warenkorb.
 *
 * - Gäste: Der Warenkorb liegt im Browser (localStorage).
 * - Angemeldete Kunden: zusätzlich in Firestore unter carts/{uid}.
 *   Beim Anmelden wird der Gast-Warenkorb mit dem gespeicherten zusammengeführt,
 *   so geht nichts verloren und der Warenkorb ist auf jedem Gerät gleich.
 *
 * Gespeichert werden nur Produkt-IDs und Mengen – NIE Preise.
 * Preise werden immer frisch aus der Produktdatenbank gelesen.
 *
 * Jede Änderung löst das Ereignis "cart:change" auf window aus.
 */
import { site } from '../config/site';
import { onUserChange } from './auth';
import { getDb, isFirebaseConfigured } from './firebase';
import type { CartLine } from './types';

const KEY = 'ds-cart';
const MAX = site.shop.maxQuantity;

/* ---------- Lokaler Speicher ---------- */

function sanitize(lines: unknown): CartLine[] {
  if (!Array.isArray(lines)) return [];
  const merged = new Map<string, number>();
  for (const l of lines) {
    if (!l || typeof l.productId !== 'string' || !Number.isInteger(l.qty) || l.qty < 1) continue;
    merged.set(l.productId, Math.min(MAX, (merged.get(l.productId) ?? 0) + l.qty));
  }
  return [...merged].map(([productId, qty]) => ({ productId, qty }));
}

export function getCart(): CartLine[] {
  try {
    return sanitize(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function save(lines: CartLine[], { sync = true } = {}) {
  const clean = sanitize(lines);
  try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch { /* ignorieren */ }
  window.dispatchEvent(new CustomEvent('cart:change', { detail: clean }));
  if (sync) scheduleRemoteSave(clean);
}

export function cartCount(lines = getCart()): number {
  return lines.reduce((sum, l) => sum + l.qty, 0);
}

export function addToCart(productId: string, qty = 1) {
  const lines = getCart();
  const line = lines.find((l) => l.productId === productId);
  if (line) line.qty = Math.min(MAX, line.qty + qty);
  else lines.push({ productId, qty: Math.min(MAX, qty) });
  save(lines);
}

export function setQuantity(productId: string, qty: number) {
  if (qty < 1) return removeFromCart(productId);
  save(getCart().map((l) => (l.productId === productId ? { ...l, qty: Math.min(MAX, qty) } : l)));
}

export function removeFromCart(productId: string) {
  save(getCart().filter((l) => l.productId !== productId));
}

/** Entfernt Produkte, die es nicht mehr gibt (z. B. ausverkauft/deaktiviert). */
export function pruneCart(validIds: Set<string>) {
  const lines = getCart();
  const kept = lines.filter((l) => validIds.has(l.productId));
  if (kept.length !== lines.length) save(kept);
}

/* ---------- Synchronisierung mit dem Kundenkonto ---------- */

let currentUid: string | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

async function loadRemote(uid: string): Promise<CartLine[]> {
  if (!isFirebaseConfigured) {
    return sanitize(JSON.parse(localStorage.getItem(`ds-demo-cart-${uid}`) ?? '[]'));
  }
  const db = await getDb();
  const { doc, getDoc } = await import('firebase/firestore');
  const snap = await getDoc(doc(db, 'carts', uid));
  return snap.exists() ? sanitize(snap.data().items) : [];
}

async function saveRemote(uid: string, lines: CartLine[]) {
  if (!isFirebaseConfigured) {
    localStorage.setItem(`ds-demo-cart-${uid}`, JSON.stringify(lines));
    return;
  }
  const db = await getDb();
  const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
  await setDoc(doc(db, 'carts', uid), { items: lines, updatedAt: serverTimestamp() });
}

const DIRTY = `${KEY}-dirty`; // "1" = lokale Änderung noch nicht im Konto gespeichert

function flushRemote(uid: string, lines: CartLine[]) {
  clearTimeout(saveTimer);
  saveRemote(uid, lines)
    .then(() => localStorage.removeItem(DIRTY))
    .catch((err) => console.warn('[cart] Speichern im Konto fehlgeschlagen', err));
}

function scheduleRemoteSave(lines: CartLine[]) {
  if (!currentUid) return;
  const uid = currentUid;
  localStorage.setItem(DIRTY, '1');
  clearTimeout(saveTimer);
  // Kurz warten, damit schnelles Klicken auf +/− nur EINEN Schreibzugriff erzeugt.
  saveTimer = setTimeout(() => flushRemote(uid, lines), 600);
}

let started = false;
/** Einmal pro Seite aufrufen (macht das Layout automatisch). */
export function startCartSync() {
  if (started) return;
  started = true;
  let wasLoggedIn = false;

  // Seite wird verlassen, während noch gespeichert werden soll → sofort senden.
  window.addEventListener('pagehide', () => {
    if (currentUid && localStorage.getItem(DIRTY) === '1') flushRemote(currentUid, getCart());
  });

  onUserChange(async (user) => {
    if (user) {
      currentUid = user.uid;
      wasLoggedIn = true;
      try {
        const remote = await loadRemote(user.uid);
        const local = getCart();
        // Wem gehört der lokale Warenkorb?
        //  - niemandem (Gast)       → mit dem Konto-Warenkorb zusammenführen
        //  - diesem Konto (Kopie)   → Stand aus dem Konto übernehmen (evtl. auf anderem Gerät geändert)
        const owner = localStorage.getItem(`${KEY}-owner`);
        //  - diesem Konto, aber ungespeichert → lokalen Stand behalten und hochladen
        const isGuestCart = !owner && local.length > 0;
        const isUnsaved = owner === user.uid && localStorage.getItem(DIRTY) === '1';
        const next = isGuestCart ? sanitize([...remote, ...local]) : isUnsaved ? local : remote;
        localStorage.setItem(`${KEY}-owner`, user.uid);
        save(next, { sync: false });
        if (isGuestCart || isUnsaved) flushRemote(user.uid, next);
      } catch (err) {
        console.warn('[cart] Laden aus dem Konto fehlgeschlagen', err);
      }
    } else {
      currentUid = null;
      if (wasLoggedIn) {
        // Nach dem Abmelden den Warenkorb auf diesem Gerät leeren (gemeinsam genutzte Geräte).
        clearTimeout(saveTimer);
        localStorage.removeItem(`${KEY}-owner`);
        localStorage.removeItem(DIRTY);
        save([], { sync: false });
      }
      wasLoggedIn = false;
    }
  });
}
