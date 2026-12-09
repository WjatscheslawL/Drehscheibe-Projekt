/**
 * Beispieldaten für den Demo-Modus (ohne Firebase-Konfiguration).
 * Dieselben Daten spielt `npm run seed` in eine echte Firestore-Datenbank ein.
 */
import type { NewsItem, Product } from './types';

export const demoNews: NewsItem[] = [
  {
    id: 'ofen-oktober',
    title: 'Neuer Ofengang: Seladon ist zurück',
    excerpt: 'Nach drei Testbränden stimmt das Grün wieder. Die ersten Becher sind im Shop.',
    body:
      'Unsere Seladon-Glasur hatte im Sommer Probleme: Sie lief zu stark und sammelte sich am Fuß. Nach drei Testbränden mit etwas mehr Kaolin passt das Ergebnis wieder.\n\nDie ersten Becher und Schalen aus dem neuen Brand sind ab sofort im Shop. Weitere Stücke folgen nach dem nächsten Ofengang.',
    publishedAt: new Date('2026-11-18T09:00:00'),
    published: true,
  },
  {
    id: 'kurse-januar',
    title: 'Drehkurse im Januar: Anmeldung offen',
    excerpt: 'Vier neue Termine für Anfänger, jeweils mit sechs Plätzen.',
    body:
      'Im Januar bieten wir vier Drehkurse für Anfänger an. Jeder Kurs hat zwei Abende und höchstens sechs Teilnehmende, damit wir genug Zeit für jede und jeden haben.\n\nDie Anmeldung läuft per E-Mail. Gutscheine für Kurse gibt es auch – sie sind ein beliebtes Weihnachtsgeschenk.',
    publishedAt: new Date('2026-11-04T09:00:00'),
    published: true,
  },
  {
    id: 'weihnachtsmarkt',
    title: 'Wir sind auf dem Weihnachtsmarkt',
    excerpt: 'Vom 28. November an jeden Samstag mit Stand am Rathausplatz.',
    body:
      'Ab dem 28. November findet ihr uns jeden Samstag auf dem Weihnachtsmarkt am Rathausplatz. Wir bringen Becher, Schalen und ein paar Einzelstücke mit, die nicht im Shop stehen.\n\nIm Shop bestellte Stücke könnt ihr dort auch abholen – schreibt uns einfach vorher.',
    publishedAt: new Date('2026-10-21T09:00:00'),
    published: true,
  },
  {
    id: 'werkstatt-tag',
    title: 'Rückblick: Tag der offenen Werkstatt',
    excerpt: 'Über 200 Gäste, ein voller Ofen und viel Ton an den Händen.',
    body:
      'Danke an alle, die beim Tag der offenen Werkstatt vorbeigekommen sind. Über 200 Gäste haben sich die Scheiben angesehen, und viele haben selbst einen ersten Zylinder gedreht.\n\nDie Fotos vom Tag hängen ab nächster Woche in der Werkstatt.',
    publishedAt: new Date('2026-09-30T09:00:00'),
    published: true,
  },
];

export const demoProducts: Product[] = [
  {
    id: 'becher-seladon',
    name: 'Becher Seladon',
    summary: 'Handlicher Becher für Kaffee oder Tee, 300 ml.',
    description:
      'Gedreht aus Westerwälder Steinzeugton und mit unserer Seladon-Glasur überzogen. Der Fuß bleibt unglasiert, damit man den Ton sieht und spürt.\n\nSpülmaschinen- und mikrowellengeeignet.',
    price: 2400,
    category: 'Becher',
    shape: 'becher',
    glaze: '#8FB3A0',
    details: { Inhalt: '300 ml', Höhe: '9 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 10,
  },
  {
    id: 'becher-kobalt',
    name: 'Becher Kobalt',
    summary: 'Tiefblau glasiert, mit breitem Henkel, 350 ml.',
    description:
      'Unsere Kobaltglasur wird im Reduktionsbrand fast schwarz an den Kanten und leuchtend blau in den Mulden.\n\nSpülmaschinen- und mikrowellengeeignet.',
    price: 2600,
    category: 'Becher',
    shape: 'becher',
    glaze: '#2A4D9B',
    details: { Inhalt: '350 ml', Höhe: '10 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 20,
  },
  {
    id: 'schale-asche',
    name: 'Müslischale Asche',
    summary: 'Flache Schale mit Holzascheglasur, Ø 15 cm.',
    description:
      'Die Ascheglasur mischen wir aus Holzasche aus dem eigenen Kaminofen. Jede Schale bekommt dadurch eine eigene Zeichnung.\n\nSpülmaschinengeeignet.',
    price: 2800,
    category: 'Schalen',
    shape: 'schale',
    glaze: '#B9B08A',
    details: { Durchmesser: '15 cm', Höhe: '6 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 30,
  },
  {
    id: 'teller-schiefer',
    name: 'Teller Schiefer',
    summary: 'Speiseteller in mattem Dunkelgrau, Ø 26 cm.',
    description:
      'Ein matter, ruhiger Teller, auf dem Essen gut aussieht. Die Glasur ist schnittfest und robust für den Alltag.\n\nSpülmaschinengeeignet.',
    price: 3400,
    category: 'Teller',
    shape: 'teller',
    glaze: '#4A5459',
    details: { Durchmesser: '26 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 40,
  },
  {
    id: 'vase-tenmoku',
    name: 'Vase Tenmoku',
    summary: 'Schlanke Vase für einzelne Zweige, 22 cm hoch.',
    description:
      'Tenmoku ist eine eisenreiche Glasur, die je nach Dicke von Rostbraun bis Schwarz wechselt. Innen glasiert und wasserdicht.',
    price: 5200,
    category: 'Vasen',
    shape: 'vase',
    glaze: '#3B2A22',
    details: { Höhe: '22 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 50,
  },
  {
    id: 'kanne-milch',
    name: 'Milchkännchen Weiß',
    summary: 'Kleines Kännchen mit sauber abreißendem Ausguss.',
    description:
      'Der Ausguss ist von Hand gezogen und tropft nicht nach. Die cremeweiße Glasur passt zu jedem Geschirr.\n\nSpülmaschinengeeignet.',
    price: 2200,
    category: 'Kannen',
    shape: 'kanne',
    glaze: '#E6E4DA',
    details: { Inhalt: '200 ml', Höhe: '9 cm', Ton: 'Steinzeug' },
    active: true,
    sortOrder: 60,
  },
];
