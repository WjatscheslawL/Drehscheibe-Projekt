/**
 * HTML-Bausteine, die auf mehreren Seiten gebraucht werden.
 * Alle Werte aus der Datenbank laufen durch escapeHtml().
 */
import { escapeHtml, formatDate, formatPrice, isoDate } from './format';
import { productVisual } from './vessel';
import type { NewsItem, Product } from './types';

export const newsUrl = (id: string) => `/news/?id=${encodeURIComponent(id)}`;
export const productUrl = (id: string) => `/shop/produkt/?id=${encodeURIComponent(id)}`;

export function renderNewsList(items: NewsItem[]): string {
  return `<ul class="news-list">${items
    .map(
      (n) => `<li class="news-item${n.imageUrl ? ' has-image' : ''}">
        <time datetime="${isoDate(n.publishedAt)}">${formatDate(n.publishedAt)}</time>
        <div>
          <h3><a href="${newsUrl(n.id)}">${escapeHtml(n.title)}</a></h3>
          <p>${escapeHtml(n.excerpt)}</p>
        </div>
        ${n.imageUrl ? `<img class="news-thumb" src="${escapeHtml(n.imageUrl)}" alt="" loading="lazy" decoding="async">` : ''}
      </li>`,
    )
    .join('')}</ul>`;
}

export function renderProductCard(p: Product): string {
  return `<li class="product-card" data-category="${escapeHtml(p.category)}">
    <a href="${productUrl(p.id)}">
      <div class="stage">${productVisual(p)}</div>
      <h3>${escapeHtml(p.name)}</h3>
      <p>${escapeHtml(p.summary)}</p>
      <p class="price">${formatPrice(p.price)}</p>
    </a>
  </li>`;
}
