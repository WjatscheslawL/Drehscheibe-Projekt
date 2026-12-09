# Architektur

## Überblick

```
                 Besucher / Admin (Browser)
                          │
     ┌────────────────────┼──────────────────────────────┐
     ▼                    ▼                              ▼
Cloudflare Pages (0 €)   Firebase (Spark, 0 €)          Brevo (Free, 0 €)
├─ statische Seiten      ├─ Authentication              ├─ Anmeldeformular
│  (HTML, CSS, JS)       │   Konten, Admin-Merkmal      │   (Double-Opt-In)
├─ Functions /api/admin  └─ Firestore                   ├─ Kontakte, Listen
│  prüft Token, hält ────────  news, products,          └─ Kampagnen-Versand
│  Brevo-Schlüssel ───────────────────────────────────────▲
└─ Workers KV: Bilder         users, carts
```

Es gibt **keinen dauerhaft laufenden Server**. Cloudflare liefert fertige Dateien aus; fast alles Dynamische
passiert im Browser: News und Produkte kommen direkt aus Firestore, Anmeldung über Firebase Authentication,
die Newsletter-Anmeldung geht direkt an Brevo.

Nur zwei Dinge brauchen Servercode, und dafür gibt es **Cloudflare Pages Functions** (`functions/`):
Aufrufe an Brevo mit dem geheimen API-Schlüssel (Abonnentenzahl, Testmail, Versand) und das Speichern von
Bildern. Die Functions laufen nur, wenn sie aufgerufen werden, und sind im Gratis-Tarif enthalten.

**Warum Astro?** Astro baut aus Komponenten (Kopfzeile, Fußzeile, Layout) normale HTML-Seiten. Feste Inhalte
wie „Über uns“ stehen dadurch sofort im HTML (gut für Suchmaschinen und schnell). JavaScript wird nur für
die interaktiven Teile geladen. Firebase wird erst nachgeladen, wenn es gebraucht wird.

## Ordnerstruktur

```
src/
  config/site.ts        Texte, Leistungen, Kontakt – hier passt man die Seite an
  layouts/Base.astro    Grundgerüst jeder öffentlichen Seite (Kopf, Fuß, Demo-Hinweis)
  layouts/AdminLayout.astro  Grundgerüst des Admin-Bereichs (Seitenleiste, Zugangssperre)
  components/           Header, Footer, Newsletter-Formular, Hero-Grafik, Logo
  pages/                Jede Datei = eine Adresse
    index.astro           /
    news/index.astro      /news/  und  /news/?id=…
    shop/index.astro      /shop/
    shop/produkt/         /shop/produkt/?id=…
    warenkorb.astro       /warenkorb/
    konto/                /konto/, /konto/login/, /konto/registrieren/, /konto/passwort/
    admin/                /admin/ (Übersicht), /admin/artikel/, /admin/artikel/neu/,
                          /admin/newsletter/, /admin/login/
    impressum, datenschutz, 404
  lib/
    firebase.ts         Verbindung zu Firebase, erkennt Demo-Modus
    data.ts             News und Produkte laden (Firestore oder Demo)
    auth.ts             Registrieren, Anmelden, Abmelden, Passwort
    cart.ts             Warenkorb inkl. Abgleich mit dem Konto
    newsletter.ts       Brevo-Anmeldung (öffentliches Formular)
    newsletter-template.ts  E-Mail-Vorlage + Prüfung (Browser UND Server)
    admin.ts            Zugangsschutz, Artikel, Bilder, Kennzahlen, Newsletter-Versand
    demo-store.ts       Speicher für den Demo-Modus
    render.ts           HTML-Bausteine (News-Liste, Produktkarte)
    vessel.ts           gezeichnete Produktbilder
    format.ts           Preise, Datum, Schutz vor Schadcode (escapeHtml)
    forms.ts            Fehlermeldungen in Formularen
    types.ts            Datenmodell als TypeScript-Typen
    demo-data.ts        Beispieldaten
  styles/global.css     gesamtes Design, Farben als Variablen
  styles/admin.css      Ergänzungen für den Admin-Bereich
functions/                  Server-Funktionen (Cloudflare Pages Functions)
  _lib/firebase-auth.ts     prüft Login-Tokens (Signatur, Projekt, Ablauf)
  _lib/brevo.ts             Brevo-API-Aufrufe
  _lib/images.ts            Regeln für Bilder (Format an den Bytes erkannt)
  api/admin/_middleware.ts  Türsteher: lässt nur Admins zu den Funktionen darunter
  api/admin/uebersicht.ts   GET  Abonnenten, Anmeldungen, Kampagnen
  api/admin/newsletter/test.ts    POST Testmail an den angemeldeten Admin
  api/admin/newsletter/senden.ts  POST Kampagne anlegen und verschicken
  api/admin/bilder/index.ts       POST Bild hochladen
  api/admin/bilder/[key].ts       DELETE Bild löschen
  bilder/[key].ts           GET  Bild öffentlich ausliefern (/bilder/…)
tests/functions.test.ts     22 automatische Tests der Server-Funktionen (npm test)
scripts/seed-firestore.ts   Beispieldaten nach Firestore kopieren
scripts/admin.ts            Admin-Rechte vergeben/entziehen (npm run admin)
firestore.rules             Sicherheitsregeln
firestore.indexes.json      Datenbank-Index für die News
```

**Regel für Erweiterungen:** Seiten rufen nur Funktionen aus `src/lib/` auf und sprechen nie direkt mit Firebase.
Wer später die Datenquelle wechselt, ändert nur `src/lib/`.

## Datenmodell

### `news/{id}`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `title` | string | ja | Überschrift |
| `excerpt` | string | | Teaser für Listen |
| `body` | string | | Text. Absätze durch eine Leerzeile trennen. Kein HTML. |
| `publishedAt` | timestamp | ja | Datum, nach dem sortiert wird |
| `published` | boolean | ja | Nur `true` ist öffentlich sichtbar |
| `imageUrl` | string | | Titelbild, immer `/bilder/<id>` (im Admin hochgeladen) |
| `imageAlt` | string | | Bildbeschreibung für Screenreader |
| `createdAt`, `createdBy` | timestamp, string | | Wann und von wem angelegt (automatisch) |

### `products/{id}`

| Feld | Typ | Pflicht | Bedeutung |
|---|---|---|---|
| `name` | string | ja | Produktname |
| `summary` | string | | Kurztext für die Übersicht |
| `description` | string | | Langtext, Absätze durch Leerzeile |
| `price` | number | ja | **Preis in Cent**, ganze Zahl (2400 = 24,00 €) |
| `category` | string | | Für den Filter im Shop |
| `shape` | string | | `becher`, `schale`, `teller`, `vase` oder `kanne` – für die Zeichnung |
| `glaze` | string | | Glasurfarbe als `#RRGGBB` |
| `imageUrl` | string | | Optional: Foto (https). Ersetzt die Zeichnung. |
| `details` | map | | z. B. `{ "Höhe": "9 cm" }` |
| `active` | boolean | ja | Nur `true` erscheint im Shop |
| `sortOrder` | number | | Reihenfolge im Shop, kleine Zahl zuerst |

Die Dokument-ID (z. B. `becher-kobalt`) erscheint in der Adresse: `/shop/produkt/?id=becher-kobalt`.
Preise in Cent vermeiden Rundungsfehler (0,1 + 0,2 ≠ 0,3 bei Kommazahlen).

### `users/{uid}` und `carts/{uid}`

Werden automatisch angelegt. `users` enthält `displayName`, `email`, `createdAt`.
`carts` enthält `items: [{ productId, qty }]` und `updatedAt`. **Preise werden nie im Warenkorb gespeichert**,
sondern immer frisch aus `products` gelesen – so kann niemand über einen manipulierten Warenkorb den Preis ändern.

## Abläufe

**Warenkorb**

1. Gast legt Produkt in den Warenkorb → Speicherung im Browser (`localStorage`).
2. Gast meldet sich an → Gast-Warenkorb und Konto-Warenkorb werden zusammengeführt und in `carts/{uid}` gespeichert.
3. Angemeldet: Jede Änderung wird nach 0,6 Sekunden ins Konto geschrieben (mehrere Klicks = ein Schreibzugriff).
   Wird die Seite vorher verlassen, wird sofort gespeichert.
4. Abmelden → Warenkorb auf diesem Gerät wird geleert (wichtig bei gemeinsam genutzten Rechnern), bleibt aber im Konto.
5. „Zur Kasse“ zeigt einen Hinweis, dass die Online-Bezahlung noch nicht freigeschaltet ist.

**Newsletter:** Formular prüft E-Mail und Einwilligung → Daten gehen an Brevo → Brevo schickt Bestätigungsmail →
erst nach dem Klick ist die Person in der Liste (Double-Opt-In, rechtlich in Deutschland erforderlich).

**Artikel mit Bild anlegen (Admin)**

1. Browser verkleinert das Foto auf höchstens 1600 px und wandelt es in WebP um.
2. Upload an `POST /api/admin/bilder` → Function prüft Token und Admin-Merkmal, erkennt das Format an den
   ersten Bytes (nicht am Dateinamen) und speichert es in Workers KV unter einem zufälligen Namen.
3. Der Browser speichert den Artikel mit `imageUrl: "/bilder/<id>.webp"` in Firestore. Die Regeln prüfen jedes Feld.
4. Scheitert Schritt 3, wird das Bild aus Schritt 2 wieder gelöscht.
5. Beim Löschen eines Artikels wird das Bild mitgelöscht.

**Newsletter verschicken (Admin)**

1. Vorschau im Browser mit derselben Vorlage (`newsletter-template.ts`), die auch der Server verwendet.
2. Testmail → `POST /api/admin/newsletter/test` → Brevo verschickt an die Adresse des angemeldeten Admins (und nur an diese).
3. Versand → Bestätigungsdialog mit Empfängerzahl → `POST /api/admin/newsletter/senden` mit zufälliger `requestId`.
4. Function legt eine Brevo-Kampagne für die Liste an und verschickt sie sofort. Dieselbe `requestId` wird
   24 Stunden lang abgelehnt – ein doppelter Klick verschickt nichts doppelt.
5. Jede Mail enthält Impressum, Datenschutz und den persönlichen Abmeldelink von Brevo.

## Admin-Rechte und Zugangsschutz

Admins sind normale Konten mit dem Merkmal `admin: true` im Login-Token („Custom Claim“). Vergeben wird es
nur über `npm run admin` mit dem Dienstkonto – niemals über die Website.

Der Schutz hat drei Ebenen:

| Ebene | Wo | Was passiert ohne Admin-Rechte |
|---|---|---|
| Oberfläche | `requireAdmin()` in `src/lib/admin.ts` | Weiterleitung zur Anmeldung bzw. „Kein Zugriff“ |
| Datenbank | `isAdmin()` in `firestore.rules` | Firestore verweigert Lesen von Entwürfen und jedes Schreiben |
| Server | `functions/api/admin/_middleware.ts` | Antwort 401/403, die Funktion läuft gar nicht erst |

Die erste Ebene ist Komfort. Wer den Browser-Code manipuliert, sieht höchstens die leere Admin-Oberfläche –
die Daten schützen die Ebenen zwei und drei.

## Sicherheit

- **Sicherheitsregeln** (`firestore.rules`): Lesen nur von veröffentlichten News und aktiven Produkten;
  Profil und Warenkorb nur durch den Eigentümer; alles andere gesperrt.
- **Schutz vor Schadcode (XSS):** Alle Inhalte aus der Datenbank laufen durch `escapeHtml()`, bevor sie in die Seite kommen.
- **Weiterleitungen** nach dem Login nur auf eigene Seiten (`safeNext()` in `forms.ts`).
- **Keine geheimen Schlüssel im Browser.** Der Brevo-API-Schlüssel liegt nur als verschlüsseltes Geheimnis bei Cloudflare; das Dienstkonto nur lokal auf deinem Rechner.
- **Token-Prüfung ohne Fremdbibliothek** (`functions/_lib/firebase-auth.ts`): Signatur mit Googles öffentlichen Schlüsseln, Projekt, Aussteller, Ablaufzeit. Getestet u. a. mit gefälschten, abgelaufenen und manipulierten Tokens.
- **Bilder** werden mit `Content-Security-Policy: default-src 'none'` und `nosniff` ausgeliefert; Dateinamen sind zufällig und werden streng geprüft.
- **Admin-Seiten** tragen `noindex` und werden nicht zwischengespeichert (`public/_headers`).
- **Spam-Schutz** beim Newsletter durch ein unsichtbares Feld, das nur Bots ausfüllen.
- **Fehlerhafte Datensätze** werden beim Laden geprüft und übersprungen (`normalize…` in `data.ts`), statt die Seite abstürzen zu lassen.

## Gratis-Grenzen und was bei Überschreitung passiert

| Dienst | Grenze | Reicht für |
|---|---|---|
| Cloudflare Pages | 500 Builds/Monat, Bandbreite unbegrenzt | täglich mehrere Code-Änderungen |
| Firestore | 50.000 Lesezugriffe und 20.000 Schreibzugriffe pro Tag | ca. 5.000 Seitenaufrufe pro Tag |
| Firebase Auth | E-Mail/Passwort ohne Nutzerlimit | – |
| Brevo | 300 E-Mails pro Tag | Newsletter an 300 Personen pro Tag |
| Cloudflare Functions | 100.000 Aufrufe pro Tag | weit mehr, als der Admin-Bereich braucht |
| Workers KV | 100.000 Lese- und 1.000 Schreibzugriffe pro Tag, 1 GB | ca. 5.000 Artikelbilder à 200 KB |

Im Spark-Tarif werden Zugriffe über dem Tageslimit bis Mitternacht (US-Pazifikzeit) abgelehnt; die Seite zeigt dann
Fehlermeldungen, es entstehen aber **keine Kosten**. Verbrauch prüfen: Firebase-Konsole → *Nutzung und Abrechnung*.

## Erweiterungspunkte

- **Artikel bearbeiten:** `updateDoc` in `src/lib/admin.ts` – die Regeln (`allow update`) erlauben es bereits.
- **Produkte verwalten:** gleiches Muster wie Artikel; die Regeln erlauben Admins schon das Schreiben in `products`.
- **Weitere Kennzahlen:** neue Zähler in `getFirestoreStats()` (Firestore) oder in `functions/api/admin/uebersicht.ts` (Brevo).
- **Bezahlung:** „Zur Kasse“ kann später auf Stripe Payment Links oder Stripe Checkout zeigen.
  Für Checkout mit dynamischem Warenkorb braucht es ein kleines Stück Servercode, z. B. eine Cloudflare Worker-Funktion (Gratis-Tarif).
- **Fotos:** Feld `imageUrl` füllen. Bilder können z. B. im Repository unter `public/produkte/` liegen.
- **Weitere Sprachen, Kategorien-Seiten, Suche:** über neue Seiten in `src/pages/` und Funktionen in `src/lib/data.ts`.

## Entscheidungen

| Entscheidung | Begründung |
|---|---|
| News aus Firestore statt aus Markdown-Dateien | Anforderung „dynamisch aus der Datenbank“; Änderungen sind sofort sichtbar, ohne Neubau. Das Git-basierte CMS aus der ersten Planung entfällt dadurch; gepflegt wird ab Step 2 im eigenen Admin-Bereich. |
| Brevo statt Mailchimp | Mailchimp Free wurde 2026 auf 250 Kontakte und 500 Mails/Monat gekürzt; Brevo erlaubt 300 Mails/Tag und sitzt in der EU. |
| Firebase statt Supabase | Supabase pausiert Gratis-Projekte nach einer Woche ohne Aktivität – für eine kleine Seite ein Ausfallrisiko. |
| Schriften selbst gehostet | Einbindung von Google Fonts über Google-Server ist in Deutschland abgemahnt worden. |
| Produktbilder gezeichnet | Seite sieht ohne Fotos fertig aus; Fotos lassen sich jederzeit pro Produkt ergänzen. |
| Bilder in Workers KV statt Firebase Storage | Firebase Storage verlangt seit 2026 den kostenpflichtigen Blaze-Tarif; KV ist im Cloudflare-Gratis-Tarif enthalten. |
| Server-Funktionen bei Cloudflare statt Firebase Functions | Firebase Functions erfordern ebenfalls Blaze. Cloudflare Functions liegen im selben Projekt wie die Seite, ohne Kosten. |
| Admin-Merkmal im Token statt Admin-Liste in der Datenbank | Firestore-Regeln und Server können es ohne zusätzlichen Datenbankzugriff prüfen. |
| Versand über Brevo-Kampagnen | Brevo kümmert sich um Abmeldelinks, Bounces und Statistik; wir speichern keine E-Mail-Adressen selbst. |
| Detailseiten mit `?id=` | Produkte kommen erst im Browser aus der Datenbank; so braucht ein neues Produkt keinen neuen Build. |
