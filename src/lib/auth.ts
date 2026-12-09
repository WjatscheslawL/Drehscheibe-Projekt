/**
 * Benutzerkonten: Registrierung, Anmeldung, Abmeldung, Passwort vergessen.
 *
 * Mit Firebase-Konfiguration → Firebase Authentication (E-Mail + Passwort).
 * Ohne → Demo-Modus: Konten liegen nur im Browser (localStorage).
 *          Das ist NUR zum Ausprobieren gedacht und nicht sicher.
 */
import { getDb, getFirebaseAuth, isFirebaseConfigured } from './firebase';
import type { AppUser } from './types';

export class AuthError extends Error {}

type Listener = (user: AppUser | null) => void;

/* ---------- Fehlermeldungen auf Deutsch ---------- */

const MESSAGES: Record<string, string> = {
  'auth/email-already-in-use': 'Für diese E-Mail-Adresse gibt es schon ein Konto. Melde dich an oder setze dein Passwort zurück.',
  'auth/invalid-email': 'Die E-Mail-Adresse ist ungültig.',
  'auth/weak-password': 'Das Passwort muss mindestens 8 Zeichen lang sein.',
  'auth/password-does-not-meet-requirements': 'Das Passwort muss mindestens 8 Zeichen lang sein.',
  'auth/invalid-credential': 'E-Mail-Adresse oder Passwort stimmen nicht.',
  'auth/wrong-password': 'E-Mail-Adresse oder Passwort stimmen nicht.',
  'auth/user-not-found': 'E-Mail-Adresse oder Passwort stimmen nicht.',
  'auth/user-disabled': 'Dieses Konto ist gesperrt. Bitte schreib uns eine E-Mail.',
  'auth/too-many-requests': 'Zu viele Versuche. Warte ein paar Minuten und versuche es dann erneut.',
  'auth/network-request-failed': 'Keine Verbindung zum Server. Prüfe deine Internetverbindung.',
};

function toAuthError(err: unknown): AuthError {
  if (err instanceof AuthError) return err;
  const code = (err as { code?: string })?.code ?? '';
  if (!MESSAGES[code]) console.error('[auth] Unerwarteter Fehler', err); // bekannte Fälle sind normale Eingabefehler
  return new AuthError(MESSAGES[code] ?? 'Das hat nicht geklappt. Bitte versuche es erneut.');
}

/* ---------- Eingaben prüfen (gilt für beide Modi) ---------- */

export const MIN_PASSWORD_LENGTH = 8;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email: string): string | null {
  return EMAIL_RE.test(email.trim()) ? null : 'Bitte gib eine gültige E-Mail-Adresse ein.';
}
export function validatePassword(pw: string): string | null {
  return pw.length >= MIN_PASSWORD_LENGTH
    ? null
    : `Das Passwort muss mindestens ${MIN_PASSWORD_LENGTH} Zeichen lang sein.`;
}

/* ---------- Demo-Modus ---------- */

const DEMO_USERS = 'ds-demo-users';
const DEMO_SESSION = 'ds-demo-session';
const demoListeners = new Set<Listener>();

interface DemoRecord { uid: string; displayName: string; hash: string; admin?: boolean }

/** Demo-Zugang für den Admin-Bereich (nur im Demo-Modus gültig). */
export const DEMO_ADMIN = { email: 'admin@beispiel.de', password: 'admin1234', name: 'Demo-Admin' };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Speicher voll/gesperrt */ }
}

async function hash(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function demoCurrent(): AppUser | null {
  const email = readJson<string | null>(DEMO_SESSION, null);
  if (!email) return null;
  const rec = readJson<Record<string, DemoRecord>>(DEMO_USERS, {})[email];
  return rec ? { uid: rec.uid, email, displayName: rec.displayName, emailVerified: true } : null;
}
function demoNotify() {
  const user = demoCurrent();
  demoListeners.forEach((l) => l(user));
}
if (typeof window !== 'undefined' && !isFirebaseConfigured) {
  // Anmelden/Abmelden in einem anderen Tab übernehmen
  window.addEventListener('storage', (e) => e.key === DEMO_SESSION && demoNotify());
}

/* ---------- Öffentliche Funktionen ---------- */

function mapFirebaseUser(u: { uid: string; email: string | null; displayName: string | null; emailVerified: boolean }): AppUser {
  return { uid: u.uid, email: u.email ?? '', displayName: u.displayName ?? '', emailVerified: u.emailVerified };
}

/** Ruft `listener` sofort und bei jeder Änderung mit dem aktuellen Nutzer auf. */
export function onUserChange(listener: Listener): () => void {
  if (!isFirebaseConfigured) {
    demoListeners.add(listener);
    queueMicrotask(() => listener(demoCurrent()));
    return () => demoListeners.delete(listener);
  }
  let unsub: (() => void) | null = null;
  let cancelled = false;
  Promise.all([getFirebaseAuth(), import('firebase/auth')])
    .then(([auth, { onAuthStateChanged }]) => {
      if (cancelled) return;
      unsub = onAuthStateChanged(auth, (u) => listener(u ? mapFirebaseUser(u) : null));
    })
    .catch((err) => {
      console.error('[auth]', err);
      listener(null);
    });
  return () => { cancelled = true; unsub?.(); };
}

/** Wartet auf den ersten bekannten Anmeldestatus. */
export function getCurrentUser(): Promise<AppUser | null> {
  return new Promise((resolve) => {
    const stop = onUserChange((u) => { stop(); resolve(u); });
  });
}

export async function register(input: { name: string; email: string; password: string }): Promise<AppUser> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) throw new AuthError('Bitte gib deinen Namen ein.');
  const e = validateEmail(email) ?? validatePassword(input.password);
  if (e) throw new AuthError(e);

  if (!isFirebaseConfigured) {
    const users = readJson<Record<string, DemoRecord>>(DEMO_USERS, {});
    if (users[email] || email === DEMO_ADMIN.email) throw toAuthError({ code: 'auth/email-already-in-use' });
    users[email] = { uid: `demo-${crypto.randomUUID()}`, displayName: name, hash: await hash(email + input.password) };
    writeJson(DEMO_USERS, users);
    writeJson(DEMO_SESSION, email);
    demoNotify();
    return demoCurrent()!;
  }

  try {
    const auth = await getFirebaseAuth();
    const { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } = await import('firebase/auth');
    const cred = await createUserWithEmailAndPassword(auth, email, input.password);
    await updateProfile(cred.user, { displayName: name });

    // Profil-Dokument anlegen (users/{uid}). Fehler hier blockieren die Registrierung nicht.
    try {
      const db = await getDb();
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore');
      await setDoc(doc(db, 'users', cred.user.uid), { displayName: name, email, createdAt: serverTimestamp() });
    } catch (err) {
      console.warn('[auth] Profil konnte nicht gespeichert werden', err);
    }
    sendEmailVerification(cred.user).catch((err) => console.warn('[auth] Bestätigungsmail', err));
    return mapFirebaseUser({ ...cred.user, displayName: name });
  } catch (err) {
    throw toAuthError(err);
  }
}

export async function login(emailRaw: string, password: string): Promise<AppUser> {
  const email = emailRaw.trim().toLowerCase();
  const e = validateEmail(email);
  if (e) throw new AuthError(e);
  if (!password) throw new AuthError('Bitte gib dein Passwort ein.');

  if (!isFirebaseConfigured) {
    const users = readJson<Record<string, DemoRecord>>(DEMO_USERS, {});
    if (email === DEMO_ADMIN.email && !users[email]) {
      users[email] = { uid: 'demo-admin', displayName: DEMO_ADMIN.name, hash: await hash(email + DEMO_ADMIN.password), admin: true };
      writeJson(DEMO_USERS, users);
    }
    const rec = users[email];
    if (!rec || rec.hash !== (await hash(email + password))) throw toAuthError({ code: 'auth/invalid-credential' });
    writeJson(DEMO_SESSION, email);
    demoNotify();
    return demoCurrent()!;
  }
  try {
    const auth = await getFirebaseAuth();
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return mapFirebaseUser(cred.user);
  } catch (err) {
    throw toAuthError(err);
  }
}

export async function logout(): Promise<void> {
  if (!isFirebaseConfigured) {
    localStorage.removeItem(DEMO_SESSION);
    demoNotify();
    return;
  }
  const auth = await getFirebaseAuth();
  const { signOut } = await import('firebase/auth');
  await signOut(auth);
}

/* ---------- Admin-Rechte & Zugangstoken ---------- */

/**
 * Prüft, ob der angemeldete Nutzer Admin ist.
 * Firebase: Merkmal ("Custom Claim") admin=true im Token, gesetzt mit `npm run admin`.
 * Das Token wird dabei frisch geholt, damit neu vergebene Rechte sofort gelten.
 *
 * WICHTIG: Diese Prüfung steuert nur, was die Oberfläche anzeigt.
 * Geschützt werden die Daten durch firestore.rules und die Prüfung in functions/.
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  if (!isFirebaseConfigured) {
    const email = readJson<string | null>(DEMO_SESSION, null);
    return Boolean(email && readJson<Record<string, DemoRecord>>(DEMO_USERS, {})[email]?.admin);
  }
  const auth = await getFirebaseAuth();
  if (!auth.currentUser) return false;
  const { getIdTokenResult } = await import('firebase/auth');
  const result = await getIdTokenResult(auth.currentUser, true);
  return result.claims.admin === true;
}

/** Zugangstoken für Aufrufe an /api/admin/… (wird vom Server geprüft). */
export async function getIdToken(): Promise<string> {
  if (!isFirebaseConfigured) return 'demo';
  const auth = await getFirebaseAuth();
  if (!auth.currentUser) throw new AuthError('Bitte melde dich erneut an.');
  return auth.currentUser.getIdToken();
}

/**
 * Passwort-Reset anfordern. Aus Datenschutzgründen sagen wir nicht,
 * ob es zu der Adresse ein Konto gibt – die Meldung ist immer gleich.
 */
export async function resetPassword(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  const e = validateEmail(email);
  if (e) throw new AuthError(e);
  if (!isFirebaseConfigured) return;
  try {
    const auth = await getFirebaseAuth();
    const { sendPasswordResetEmail } = await import('firebase/auth');
    await sendPasswordResetEmail(auth, email);
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === 'auth/user-not-found') return;
    throw toAuthError(err);
  }
}
