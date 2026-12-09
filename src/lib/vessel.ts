/**
 * Zeichnet eine Produktabbildung als SVG: Gefäßform + Glasurfarbe.
 * Der Fuß bleibt – wie bei echter Keramik – unglasiert (Tonfarbe).
 *
 * So hat jedes Produkt sofort ein stimmiges Bild, auch ohne Foto.
 * Sobald ein Produkt ein `imageUrl` hat, wird stattdessen das Foto gezeigt.
 */
import type { Product, VesselShape } from './types';
import { escapeHtml } from './format';

const CLAY = '#C9B59C';

interface ShapeDef { body: string; extra?: (glaze: string) => string; drip: number }

const SHAPES: Record<VesselShape, ShapeDef> = {
  becher: {
    body: 'M62 52Q62 46 68 46L132 46Q138 46 138 52L135 160Q134 168 126 168L74 168Q66 168 65 160Z',
    extra: (g) => `<path d="M137 72C172 72 172 136 135 136" fill="none" stroke="${g}" stroke-width="11" stroke-linecap="round"/>`,
    drip: 142,
  },
  schale: {
    body: 'M28 78L172 78C170 124 142 150 114 153L113 162L87 162L86 153C58 150 30 124 28 78Z',
    extra: (g) => `<ellipse cx="100" cy="78" rx="72" ry="11" fill="${g}"/><ellipse cx="100" cy="80" rx="64" ry="8" fill="#000" opacity=".18"/>`,
    drip: 134,
  },
  teller: {
    body: 'M18 108A82 30 0 0 0 182 108L176 120A76 26 0 0 1 24 120Z',
    extra: (g) => `<ellipse cx="100" cy="108" rx="82" ry="30" fill="${g}"/><ellipse cx="100" cy="106" rx="52" ry="17" fill="#fff" opacity=".12"/>`,
    drip: 116,
  },
  vase: {
    body: 'M86 28L114 28L111 46C152 70 152 140 128 168L72 168C48 140 48 70 89 46Z',
    drip: 146,
  },
  kanne: {
    body: 'M70 52L126 52L150 40L136 60C150 92 150 140 132 168L68 168C50 140 50 92 70 60Z',
    extra: (g) => `<path d="M64 74C30 76 32 136 66 136" fill="none" stroke="${g}" stroke-width="11" stroke-linecap="round"/>`,
    drip: 144,
  },
};

/** Kleiner deterministischer Zufall: gleiche ID → gleiche Laufspur der Glasur */
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507)) >>> 0) / 4294967296;
}

function dripPath(y: number, rand: () => number): string {
  let d = `M0 0H200V${y}`;
  for (let x = 200; x > 0; x -= 20) {
    const depth = y + 3 + rand() * 9;
    d += `Q${x - 10} ${depth.toFixed(1)} ${x - 20} ${y}`;
  }
  return d + 'Z';
}

export function vesselSvg(p: Pick<Product, 'id' | 'name' | 'shape' | 'glaze'>): string {
  const def = SHAPES[p.shape] ?? SHAPES.becher;
  const uid = `v${Math.random().toString(36).slice(2, 8)}`;
  const rand = seeded(p.id);
  return `<svg class="vessel" viewBox="0 0 200 200" role="img" aria-label="${escapeHtml(p.name)}">
  <defs>
    <clipPath id="${uid}c"><path d="${def.body}"/></clipPath>
    <linearGradient id="${uid}g" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/>
      <stop offset=".35" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </linearGradient>
  </defs>
  <ellipse cx="100" cy="176" rx="64" ry="6" fill="#000" opacity=".12"/>
  ${def.extra?.(p.glaze) ?? ''}
  <path d="${def.body}" fill="${CLAY}"/>
  <g clip-path="url(#${uid}c)">
    <path d="${dripPath(def.drip, rand)}" fill="${p.glaze}"/>
    <rect width="200" height="200" fill="url(#${uid}g)"/>
  </g>
</svg>`;
}

/** Foto, falls vorhanden – sonst Zeichnung. Immer als HTML-String. */
export function productVisual(p: Product): string {
  if (p.imageUrl) {
    return `<img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" loading="lazy" decoding="async">`;
  }
  return vesselSvg(p);
}
