/**
 * Admin-Rechte vergeben oder entziehen.
 *
 *   npm run admin -- freigeben chef@beispiel.de
 *   npm run admin -- entziehen chef@beispiel.de
 *   npm run admin -- liste
 *
 * Das Konto muss vorher auf der Website registriert worden sein.
 * Voraussetzung wie bei `npm run seed`: GOOGLE_APPLICATION_CREDENTIALS zeigt
 * auf die Dienstkonto-JSON (docs/EINRICHTUNG.md, Schritt 4).
 *
 * Technisch: Das Konto bekommt das Merkmal ("Custom Claim") admin=true.
 * Es steht im Login-Token und wird von firestore.rules und functions/ geprüft.
 */
export {};

const [command, emailArg] = process.argv.slice(2);
const usage = () => {
  console.log('Verwendung:\n  npm run admin -- freigeben <E-Mail>\n  npm run admin -- entziehen <E-Mail>\n  npm run admin -- liste');
  process.exit(1);
};
if (!['freigeben', 'entziehen', 'liste'].includes(command ?? '')) usage();
if (command !== 'liste' && !emailArg) usage();

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Fehlt: GOOGLE_APPLICATION_CREDENTIALS (Pfad zur Dienstkonto-JSON). Siehe docs/EINRICHTUNG.md.');
  process.exit(1);
}

const { initializeApp, applicationDefault } = await import('firebase-admin/app');
const { getAuth } = await import('firebase-admin/auth');
initializeApp({ credential: applicationDefault() });
const auth = getAuth();

if (command === 'liste') {
  let pageToken: string | undefined;
  let count = 0;
  do {
    const page = await auth.listUsers(1000, pageToken);
    for (const u of page.users) {
      if (u.customClaims?.admin === true) { console.log(`• ${u.email} (${u.uid})`); count++; }
    }
    pageToken = page.pageToken;
  } while (pageToken);
  console.log(count ? `\n${count} Admin(s).` : 'Es gibt noch keine Admins.');
  process.exit(0);
}

const email = emailArg!.trim().toLowerCase();
let user;
try {
  user = await auth.getUserByEmail(email);
} catch {
  console.error(`Kein Konto mit ${email} gefunden. Bitte zuerst auf der Website registrieren.`);
  process.exit(1);
}
const claims = { ...(user.customClaims ?? {}) };
if (command === 'freigeben') claims.admin = true;
else delete claims.admin;
await auth.setCustomUserClaims(user.uid, claims);
console.log(command === 'freigeben'
  ? `✔ ${email} ist jetzt Admin. Bitte einmal ab- und wieder anmelden.`
  : `✔ ${email} hat keine Admin-Rechte mehr (wirksam spätestens nach einer Stunde).`);
