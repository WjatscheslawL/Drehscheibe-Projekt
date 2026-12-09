/**
 * Firebase-Anbindung.
 *
 * - Ist in der .env eine Firebase-Konfiguration hinterlegt, wird Firebase
 *   beim ersten Bedarf geladen (dynamischer Import = kleiner Start-Download).
 * - Fehlt sie, läuft die Seite im Demo-Modus (siehe demo-data.ts / auth.ts).
 *
 * WICHTIG: Das Projekt muss im Spark-Tarif (kostenlos) bleiben.
 * Es wird kein Servercode (Cloud Functions) benötigt.
 */
import type { FirebaseApp } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID,
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

/** true, wenn alle Pflichtwerte gesetzt sind. Sonst: Demo-Modus. */
export const isFirebaseConfigured = Boolean(
  config.apiKey && config.authDomain && config.projectId && config.appId,
);

let appPromise: Promise<FirebaseApp> | null = null;

function getApp(): Promise<FirebaseApp> {
  if (!isFirebaseConfigured) {
    return Promise.reject(new Error('Firebase ist nicht konfiguriert (Demo-Modus).'));
  }
  appPromise ??= import('firebase/app').then(({ initializeApp, getApps }) =>
    getApps()[0] ?? initializeApp(config),
  );
  return appPromise;
}

let dbPromise: Promise<Firestore> | null = null;
export function getDb(): Promise<Firestore> {
  dbPromise ??= Promise.all([getApp(), import('firebase/firestore')]).then(
    ([app, { getFirestore }]) => getFirestore(app),
  );
  return dbPromise;
}

let authPromise: Promise<Auth> | null = null;
export function getFirebaseAuth(): Promise<Auth> {
  authPromise ??= Promise.all([getApp(), import('firebase/auth')]).then(
    ([app, { getAuth }]) => {
      const auth = getAuth(app);
      auth.languageCode = 'de'; // E-Mails (Bestätigung, Passwort) auf Deutsch
      return auth;
    },
  );
  return authPromise;
}
