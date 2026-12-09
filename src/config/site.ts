/**
 * Zentrale Inhalte der Webseite.
 *
 * Alles, was sich selten ändert (Name, Leistungen, Über-uns-Text, Kontakt),
 * steht hier an EINER Stelle. Für eine andere Organisation reicht es,
 * diese Datei anzupassen – das Layout bleibt gleich.
 *
 * Inhalte, die sich oft ändern (News, Produkte), kommen aus Firestore.
 */

export const site = {
  name: 'Drehscheibe',
  tagline: 'Keramikwerkstatt',
  description:
    'Handgedrehte Gebrauchskeramik, Töpferkurse und Auftragsarbeiten aus einer kleinen Werkstatt.',
  url: 'https://www.example.de', // nach dem Kauf der Domain ersetzen

  hero: {
    title: 'Keramik für jeden Tag, auf der Scheibe gedreht.',
    text:
      'Wir drehen Becher, Schalen und Teller in kleinen Serien, brennen sie bei 1.240\u00A0°C und glasieren sie von Hand. Im Shop findest du, was gerade aus dem Ofen kommt.',
    primaryCta: { label: 'Zum Shop', href: '/shop/' },
    secondaryCta: { label: 'Kurse ansehen', href: '/#leistungen' },
  },

  services: [
    {
      name: 'Drehkurs für Anfänger',
      text: 'Zwei Abende an der Scheibe: zentrieren, aufbrechen, hochziehen. Am Ende nimmst du zwei glasierte Stücke mit nach Hause.',
      price: 'ab 129 €',
    },
    {
      name: 'Offene Werkstatt',
      text: 'Für alle, die schon drehen können: Scheibe, Ton und Brennofen stehen dienstags und donnerstags zur Verfügung.',
      price: '18 € pro Abend',
    },
    {
      name: 'Geschirr für Gastronomie',
      text: 'Teller und Schalen in deiner Farbe und Größe, abgestimmt auf Spülmaschine und Alltag im Restaurant.',
      price: 'auf Anfrage',
    },
    {
      name: 'Brennservice',
      text: 'Du hast selbst gebaut oder glasiert? Wir brennen deine Stücke im nächsten Ofengang mit.',
      price: 'ab 6 € pro Stück',
    },
  ],

  about: {
    title: 'Über uns',
    paragraphs: [
      'Die Drehscheibe ist eine Werkstatt mit zwei Scheiben, einem Gasofen und viel Regalplatz. Angefangen hat alles mit einem Kurs an der Volkshochschule, heute verkaufen wir an Cafés, auf Märkten und hier im Shop.',
      'Wir arbeiten mit Steinzeugton aus dem Westerwald und mischen unsere Glasuren selbst. Jedes Stück ist ein bisschen anders – kleine Unterschiede in Farbe und Form gehören dazu.',
    ],
    facts: [
      { label: 'Gegründet', value: '2016' },
      { label: 'Brenntemperatur', value: '1.240\u00A0°C' },
      { label: 'Kursplätze pro Abend', value: '6' },
    ],
  },

  contact: {
    street: 'Musterstraße 12',
    city: '12345 Musterstadt',
    email: 'hallo@example.de',
    phone: '+49 123 456789',
    hours: 'Di–Fr 14–19 Uhr, Sa 10–14 Uhr',
  },

  shop: {
    priceNote: 'Alle Preise inkl. MwSt., zzgl. Versand.',
    maxQuantity: 20,
  },
} as const;

export type Site = typeof site;
