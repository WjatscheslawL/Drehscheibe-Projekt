/**
 * Spielt die Beispiel-News und -Produkte in Firestore ein.
 *
 *   Probelauf (schreibt nichts):  npm run seed -- --dry-run
 *   Echt einspielen:              npm run seed
 *
 * Voraussetzung: Dienstkonto-Schlüssel (JSON) aus der Firebase-Konsole,
 * Pfad in der Umgebungsvariable GOOGLE_APPLICATION_CREDENTIALS.
 * Details: docs/EINRICHTUNG.md, Schritt 4.
 *
 * Läuft lokal auf deinem Rechner, nicht auf der Webseite. Das Dienstkonto
 * umgeht die Sicherheitsregeln – die JSON-Datei niemals ins Repository legen!
 */
import { demoNews, demoProducts } from '../src/lib/demo-data.ts';

const dryRun = process.argv.includes('--dry-run');

const docs = [
  ...demoNews.map(({ id, ...data }) => ({ path: `news/${id}`, data })),
  ...demoProducts.map(({ id, ...data }) => ({ path: `products/${id}`, data })),
];

if (dryRun) {
  for (const d of docs) console.log(`[Probelauf] ${d.path}`);
  console.log(`\n${docs.length} Dokumente würden geschrieben. Nichts wurde verändert.`);
  process.exit(0);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Fehlt: GOOGLE_APPLICATION_CREDENTIALS (Pfad zur Dienstkonto-JSON). Siehe docs/EINRICHTUNG.md.');
  process.exit(1);
}

const { initializeApp, applicationDefault } = await import('firebase-admin/app');
const { getFirestore } = await import('firebase-admin/firestore');

initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const batch = db.batch();
for (const d of docs) batch.set(db.doc(d.path), d.data);
await batch.commit();
console.log(`${docs.length} Dokumente geschrieben.`);
