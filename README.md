# Drehscheibe – Website mit Shop, Kundenkonto und Newsletter

Webpräsenz für eine kleine Organisation – als Beispiel eine Keramikwerkstatt – mit öffentlichem Bereich (Step 1) und Admin-Dashboard (Step 2).
Laufende Kosten: **0 €** (nur die Domain kostet Geld).

| Bereich | Was es kann | Technik |
|---|---|---|
| Startseite | Hero, Leistungen, Über uns, die 3 neuesten News | Astro (statisch) + Firestore |
| News | Liste und Einzelartikel, live aus der Datenbank | Firestore |
| Shop | Übersicht mit Filter, Detailseite, Warenkorb bis „Zur Kasse“ | Firestore + localStorage |
| Kundenkonto | Registrieren, Anmelden, Passwort vergessen, Abmelden | Firebase Authentication |
| Newsletter | Anmeldeformular mit Prüfung und Double-Opt-In | Brevo |
| **Admin: Übersicht** | Abonnenten, Kundenkonten, Artikel, Produkte, neueste Anmeldungen | Firestore + Brevo |
| **Admin: Artikel** | Anlegen mit Bild-Upload, veröffentlichen/zurückziehen, löschen | Firestore + Workers KV |
| **Admin: Newsletter** | Schreiben mit Live-Vorschau, Testmail, Versand an alle, Verlauf | Brevo über Cloudflare Functions |

## Schnellstart (Demo-Modus, ohne jede Einrichtung)

Voraussetzung: [Node.js](https://nodejs.org) ab Version 22.18.

```bash
npm install
npm run dev
```

Dann <http://localhost:4321> öffnen. Ohne `.env` läuft die Seite im **Demo-Modus**: Beispiel-News und -Produkte, Konten nur im eigenen Browser. Ein schwarzer Balken oben weist darauf hin.

**Admin-Bereich im Demo-Modus:** <http://localhost:4321/admin/> mit `admin@beispiel.de` / `admin1234`. Artikel, Bilder und „versendete“ Newsletter werden nur im Browser gespeichert; es wird nichts verschickt.

## Live schalten

Die vollständige Anleitung steht in **[docs/EINRICHTUNG.md](docs/EINRICHTUNG.md)**:

1. Firebase-Projekt anlegen (Spark-Tarif, kostenlos)
2. Werte in `.env` eintragen
3. Sicherheitsregeln veröffentlichen
4. Beispieldaten einspielen
5. Brevo-Formular anlegen
6. Auf Cloudflare Pages veröffentlichen
7. Admin-Bereich: Admin freischalten, Bilder-Speicher, Brevo-API-Schlüssel

## Befehle

| Befehl | Wirkung |
|---|---|
| `npm run dev` | Entwicklungsserver mit Live-Neuladen |
| `npm run build` | Fertige Seite nach `dist/` bauen |
| `npm run preview` | Gebaute Seite lokal ansehen |
| `npm run dev:full` | Seite **mit** Server-Funktionen lokal starten (braucht `.dev.vars`) |
| `npm run check` | TypeScript-Prüfung für Seite und Server-Funktionen (soll 0 Fehler zeigen) |
| `npm test` | 22 automatische Tests der Server-Funktionen (Login-Prüfung, Upload, Versand) |
| `npm run admin -- freigeben <E-Mail>` | Konto zum Admin machen (`entziehen`, `liste` ebenso) |
| `npm run seed -- --dry-run` | Zeigt, welche Beispieldaten eingespielt würden |
| `npm run seed` | Beispieldaten in Firestore einspielen |
| `npm run deploy:rules` | Firestore-Regeln und -Index veröffentlichen |

## Wo ändere ich was?

| Ich möchte … | Datei |
|---|---|
| Name, Texte, Leistungen, Kontakt ändern | `src/config/site.ts` |
| Farben oder Schriften ändern | `src/styles/global.css` (Block `:root`) |
| News schreiben, Newsletter verschicken | `/admin/` im Browser |
| Aussehen der Newsletter-E-Mail ändern | `src/lib/newsletter-template.ts` |
| Produkte pflegen | Firebase-Konsole → Firestore |
| Impressum / Datenschutz ausfüllen | `src/pages/impressum.astro`, `src/pages/datenschutz.astro` |

Wie alles zusammenhängt: **[docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md)**.

## Vor dem Livegang

- [ ] Impressum und Datenschutzerklärung vollständig ausfüllen (gelb markierte Stellen) und prüfen lassen
- [ ] In `src/config/site.ts` echte Kontaktdaten und die Domain eintragen
- [ ] Firebase-Projekt im **Spark-Tarif** lassen – kein Abrechnungskonto verknüpfen
- [ ] Testkonto anlegen, Produkt in den Warenkorb legen, auf zweitem Gerät anmelden → Warenkorb ist da
- [ ] Newsletter mit eigener Adresse testen → Bestätigungsmail kommt an
- [ ] Admin freigeschaltet, KV-Bindung `SPEICHER` und Brevo-Variablen gesetzt (EINRICHTUNG.md, Schritt 7)
- [ ] Absender-Domain in Brevo authentifiziert (sonst landen Newsletter oft im Spam)
- [ ] Funktionstest aus EINRICHTUNG.md, Schritt 7.7 durchgeklickt
