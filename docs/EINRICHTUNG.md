# Einrichtung: vom Demo-Modus zur echten Website

Dauer: etwa 1 bis 2 Stunden. Alle Dienste sind kostenlos; es wird nirgends eine Kreditkarte benötigt.

> Die Oberflächen von Firebase, Brevo und Cloudflare ändern sich gelegentlich. Wenn ein Menüpunkt anders heißt, hilft die Suche in der jeweiligen Konsole.

---

## 1. Firebase-Projekt anlegen

1. <https://console.firebase.google.com> öffnen und **Projekt hinzufügen**. Google Analytics kann aus bleiben.
2. Auf der Projektübersicht **Web-App hinzufügen** (Symbol `</>`). Firebase Hosting **nicht** ankreuzen – wir hosten bei Cloudflare.
3. Firebase zeigt ein `firebaseConfig`-Objekt an. Diese Werte brauchst du in Schritt 2.

**Authentication einschalten**

- *Build → Authentication → Jetzt starten → Anmeldemethode*: **E-Mail/Passwort** aktivieren.
- *Authentication → Vorlagen*: Sprache auf **Deutsch** stellen (Bestätigungs- und Passwort-E-Mails).
- *Authentication → Einstellungen → Autorisierte Domains*: später deine Domain und die `…pages.dev`-Adresse eintragen (Schritt 6).

**Firestore anlegen**

- *Build → Firestore Database → Datenbank erstellen*
- Standort: eine **EU-Region**, z. B. `europe-west3` (Frankfurt). Das ist wichtig für den Datenschutz und lässt sich später **nicht mehr ändern**.
- Modus: **Produktionsmodus** (alles gesperrt – unsere Regeln öffnen nur das Nötige).

> ⚠️ **Kostenschutz:** Das Projekt bleibt im **Spark-Tarif**. Verknüpfe niemals ein Abrechnungskonto. Solange keins verknüpft ist, kann keine Rechnung entstehen – im schlimmsten Fall greifen nur die täglichen Gratis-Limits.

## 2. Werte in `.env` eintragen

```bash
cp .env.example .env
```

Die Werte aus `firebaseConfig` übertragen:

| `firebaseConfig` | `.env` |
|---|---|
| `apiKey` | `PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `PUBLIC_FIREBASE_PROJECT_ID` |
| `appId` | `PUBLIC_FIREBASE_APP_ID` |
| `messagingSenderId` | `PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |

Diese Werte sind **nicht geheim** – sie stehen später ohnehin im Browser-Code. Geschützt werden die Daten durch die Sicherheitsregeln aus Schritt 3.

`npm run dev` neu starten: Der Demo-Balken ist weg, die Seite spricht mit Firebase.

## 3. Sicherheitsregeln und Index veröffentlichen

```bash
npx firebase-tools login
npx firebase-tools use --add      # dein Projekt auswählen, Alias z. B. "default"
npm run deploy:rules
```

Das veröffentlicht `firestore.rules` und `firestore.indexes.json`. Der Index für die News braucht danach ein paar Minuten (*Firestore → Indexe*, Status „Aktiviert“). Bis dahin zeigt die News-Liste eine Fehlermeldung.

## 4. Beispieldaten einspielen (optional)

1. *Projekteinstellungen → Dienstkonten → Neuen privaten Schlüssel generieren*.
2. Die JSON-Datei **außerhalb** des Projektordners speichern. Sie hat Vollzugriff und gehört niemals ins Repository.
3. Einspielen:

```bash
# macOS / Linux
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/geheim/drehscheibe-dienstkonto.json"
# Windows PowerShell
$env:GOOGLE_APPLICATION_CREDENTIALS="C:\geheim\drehscheibe-dienstkonto.json"

npm run seed -- --dry-run   # erst ansehen
npm run seed                # dann schreiben
```

Bis der Admin-Bereich (Step 2) fertig ist, pflegst du News und Produkte direkt in der Firebase-Konsole. Die Felder sind in [ARCHITEKTUR.md](ARCHITEKTUR.md#datenmodell) beschrieben.

## 5. Newsletter mit Brevo

1. Kostenloses Konto auf <https://www.brevo.com> anlegen.
2. Unter *Kontakte → Listen* eine Liste „Newsletter“ anlegen.
3. Im Bereich *Formulare* ein **Anmeldeformular** erstellen:
   - Liste „Newsletter“ wählen
   - **Double-Opt-In** aktivieren und die Bestätigungsmail auf Deutsch anpassen
   - ein Feld für die **Einwilligung (DSGVO/Opt-in)** hinzufügen
4. Formular speichern → *Teilen → HTML-Code einbetten*. Im Code steht ein `<form … action="https://….sibforms.com/serve/…">`. Diese Adresse in `.env` eintragen:

```
PUBLIC_BREVO_FORM_ACTION=https://xxxx.sibforms.com/serve/MUIF…
```

5. Im HTML-Code von Brevo prüfen, dass die Felder `EMAIL` und `OPT_IN` heißen. Heißen sie anders, die Namen in `src/lib/newsletter.ts` anpassen.
6. Mit der eigenen Adresse testen: Bestätigungsmail kommt → Link klicken → Kontakt steht in der Liste.

> Der Gratis-Tarif erlaubt 300 E-Mails pro Tag. Bei mehr Abonnenten verschickt man die Kampagne über mehrere Tage.

## 6. Veröffentlichen auf Cloudflare Pages

1. Projekt in ein GitHub-Repository hochladen (privat ist in Ordnung). `.env` und die Dienstkonto-JSON werden durch `.gitignore` ausgeschlossen.
2. <https://dash.cloudflare.com> → *Workers & Pages → Erstellen → Pages → Mit Git verbinden* → Repository wählen.
3. Build-Einstellungen:

| Einstellung | Wert |
|---|---|
| Framework-Voreinstellung | Astro |
| Build-Befehl | `npm run build` |
| Ausgabeverzeichnis | `dist` |
| Umgebungsvariablen | alle `PUBLIC_…`-Werte aus deiner `.env`, dazu `NODE_VERSION` = `22` |

4. Nach dem ersten Build ist die Seite unter `https://<projekt>.pages.dev` erreichbar.
5. *Benutzerdefinierte Domains* → eigene Domain verbinden.
6. **Wichtig:** Beide Adressen (`<projekt>.pages.dev` und deine Domain) in Firebase unter *Authentication → Autorisierte Domains* eintragen. Sonst schlägt die Anmeldung auf der Live-Seite fehl.

Ab jetzt baut Cloudflare bei jedem `git push` automatisch neu. Neue News und Produkte in Firestore erscheinen **sofort**, ohne neuen Build.

---

## Fehlersuche

| Symptom | Ursache und Lösung |
|---|---|
| Demo-Balken erscheint trotz `.env` | Dev-Server neu starten. Auf Cloudflare: Umgebungsvariablen gesetzt? Danach neu bauen. |
| „News konnten nicht geladen werden“ | Index noch im Aufbau (Schritt 3) oder Regeln nicht veröffentlicht. Browser-Konsole (F12) zeigt die genaue Meldung. |
| Produkt fehlt im Shop | Feld `active` muss `true` (Boolean, nicht Text) sein; `price` eine ganze Zahl in Cent. |
| Anmeldung live geht nicht, lokal schon | Domain fehlt in den autorisierten Domains (Schritt 6). |
| Newsletter: Meldung erscheint, aber keine E-Mail | Formular-Adresse prüfen, Spam-Ordner prüfen, in Brevo nachsehen, ob Double-Opt-In aktiv ist. |

---

## 7. Admin-Bereich einrichten (`/admin`)

Der Admin-Bereich braucht drei Dinge: ein Konto mit Admin-Rechten, einen Speicher für Bilder und den Brevo-API-Schlüssel für Abonnentenzahl und Versand. Alles bleibt kostenlos.

### 7.1 Admin-Konto freischalten

1. Auf der Live-Seite unter `/konto/registrieren/` ein normales Konto anlegen (z. B. mit der Adresse des Geschäftsführers).
2. Auf deinem Rechner (Dienstkonto wie in Schritt 4):

```bash
npm run admin -- freigeben chef@beispiel.de
npm run admin -- liste          # zeigt alle Admins
npm run admin -- entziehen chef@beispiel.de
```

3. Einmal ab- und wieder anmelden, dann unter `/admin/login/` einloggen.

> Rechte werden nicht in der Datenbank gespeichert, sondern als Merkmal im Login-Token. Niemand kann sie sich über die Website selbst geben.

### 7.2 Firestore-Regeln erneut veröffentlichen

Die Regeln wurden für den Admin-Bereich erweitert (Admins dürfen Artikel schreiben und Kundenkonten zählen):

```bash
npm run deploy:rules
```

### 7.3 Bilder-Speicher (Cloudflare Workers KV)

1. Cloudflare-Dashboard → *Speicher & Datenbanken → KV* → **Namespace erstellen**, Name z. B. `drehscheibe-speicher`.
2. Pages-Projekt → *Einstellungen → Bindungen* → **KV-Namespace hinzufügen**:
   - Variablenname: `SPEICHER` (genau so)
   - Namespace: `drehscheibe-speicher`
3. Für Produktion **und** Vorschau einrichten.

### 7.4 Brevo für Abonnentenzahl und Versand

1. **API-Schlüssel:** Brevo → *SMTP & API → API-Schlüssel → Neuen Schlüssel erstellen*. Den Schlüssel sofort kopieren; er wird nur einmal angezeigt.
2. **Listen-ID:** *Kontakte → Listen*. Die Zahl in der Spalte „ID“ der Liste „Newsletter“ notieren. Es muss **dieselbe Liste** sein, in die das Anmeldeformular (Schritt 5) einträgt.
3. **Absender bestätigen:** *Absender, Domains & dedizierte IPs → Absender hinzufügen*, z. B. `newsletter@deine-domain.de`. Brevo verschickt nur von bestätigten Absendern.
4. **Empfohlen:** Unter *Domains* deine Domain authentifizieren (DNS-Einträge DKIM/DMARC). Sonst landen Newsletter häufiger im Spam.

### 7.5 Variablen im Cloudflare-Dashboard

Pages-Projekt → *Einstellungen → Variablen und Geheimnisse* (Produktion und Vorschau):

| Name | Wert | Typ |
|---|---|---|
| `FIREBASE_PROJECT_ID` | deine Firebase-Projekt-ID | Text |
| `BREVO_API_KEY` | Schlüssel aus 7.4 | **Geheimnis (verschlüsseln)** |
| `BREVO_LIST_ID` | Listen-ID aus 7.4, z. B. `3` | Text |
| `BREVO_SENDER_EMAIL` | bestätigter Absender aus 7.4 | Text |
| `BREVO_SENDER_NAME` | z. B. `Drehscheibe` | Text |

Danach einmal neu bereitstellen (*Bereitstellungen → Erneut bereitstellen*), damit die Werte gelten.

### 7.6 Lokal mit Server-Funktionen testen (optional)

`npm run dev` startet nur die Website; die Server-Funktionen laufen damit nicht. Für einen lokalen Test mit echten Diensten:

```bash
cp .dev.vars.example .dev.vars    # Werte aus 7.5 eintragen
npm run dev:full                  # baut die Seite und startet sie mit Functions auf http://localhost:8788
```

Lokal legt Wrangler einen eigenen, leeren Bilder-Speicher an.

### 7.7 Funktionstest nach dem Livegang

1. `/admin/` ohne Anmeldung öffnen → Weiterleitung zur Anmeldung.
2. Mit einem Kundenkonto anmelden → „Kein Zugriff“.
3. Als Admin: Übersicht zeigt die Abonnentenzahl aus Brevo.
4. Artikel mit Bild anlegen → erscheint auf der Startseite mit Bild. Danach wieder löschen.
5. Newsletter: „Testmail an mich“ → Mail kommt an. Erst dann „An alle senden“.

### Fehlersuche Admin-Bereich

| Meldung / Symptom | Ursache und Lösung |
|---|---|
| „Kein Zugriff“, obwohl freigeschaltet | Ab- und wieder anmelden, damit das neue Token gilt. `npm run admin -- liste` prüfen. |
| „Server-Funktion nicht gefunden“ | Seite läuft über `npm run dev` statt Cloudflare oder `npm run dev:full`. |
| „Server nicht vollständig eingerichtet. Es fehlt: …“ | Die genannte Variable bzw. die KV-Bindung `SPEICHER` fehlt (7.3/7.5). |
| „Brevo lehnt den API-Schlüssel ab“ | `BREVO_API_KEY` falsch oder gelöscht. Neuen Schlüssel erzeugen. |
| „Brevo: … sender …“ | Absender in Brevo nicht bestätigt (7.4). |
| „Keine Berechtigung zum Speichern“ | Regeln aus 7.2 noch nicht veröffentlicht. |
| Abonnentenzahl 0, obwohl sich Leute angemeldet haben | Anmeldung noch nicht per E-Mail bestätigt (Double-Opt-In) oder falsche `BREVO_LIST_ID`. |

### Optional: zusätzliche Absicherung mit Cloudflare Access

Wer `/admin` zusätzlich vor fremden Blicken verbergen will, kann in Cloudflare *Zero Trust → Access* eine Anwendung für den Pfad `/admin*` anlegen und nur bestimmte E-Mail-Adressen zulassen. Für kleine Teams ist das kostenlos. Nötig ist es nicht: Die Daten sind bereits durch Regeln und Server-Prüfung geschützt; die Admin-Seiten selbst enthalten keine Daten.
