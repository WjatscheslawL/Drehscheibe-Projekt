/**
 * Datenmodell – so sehen die Dokumente in Firestore aus.
 * Ausführlich beschrieben in docs/ARCHITEKTUR.md.
 */

/** Collection "news" */
export interface NewsItem {
  id: string;
  title: string;
  excerpt: string;
  /** Fließtext. Absätze durch eine Leerzeile trennen. Kein HTML. */
  body: string;
  publishedAt: Date;
  published: boolean;
  /** Optional: Titelbild, z. B. "/bilder/3f2a….webp" (hochgeladen im Admin-Bereich) */
  imageUrl?: string;
  /** Optional: Bildbeschreibung für Screenreader */
  imageAlt?: string;
}

export type VesselShape = 'becher' | 'schale' | 'teller' | 'vase' | 'kanne';

/** Collection "products" */
export interface Product {
  id: string;
  name: string;
  /** Kurztext für die Übersicht */
  summary: string;
  /** Langtext für die Detailseite. Absätze durch eine Leerzeile trennen. */
  description: string;
  /** Preis in Cent (ganze Zahl), z. B. 2400 = 24,00 € */
  price: number;
  category: string;
  /** Form für die gezeichnete Produktabbildung */
  shape: VesselShape;
  /** Glasurfarbe als Hex-Wert, z. B. "#2A4D9B" */
  glaze: string;
  /** Optional: echtes Foto (https-URL). Hat Vorrang vor der Zeichnung. */
  imageUrl?: string;
  /** Eckdaten für die Detailseite, z. B. { "Höhe": "9 cm" } */
  details?: Record<string, string>;
  active: boolean;
  sortOrder: number;
}

export interface CartLine {
  productId: string;
  qty: number;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}
