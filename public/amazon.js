import { el } from './dom.js';

// Amazon detail page URL for an item's ASIN, or null if the item has none.
export function amazonUrl(asin) {
  return asin ? `https://www.amazon.ca/dp/${asin}` : null;
}

// Anchor to the Amazon detail page for an item's ASIN. Returns null when the
// item has no ASIN. Clicks are stopped so they don't trigger the parent
// tile/row navigation to the item detail screen.
export function renderAmazonLink(item, label = 'Amazon') {
  const url = amazonUrl(item.asin);
  if (!url) return null;
  return el('a', {
    class: 'amazon-link',
    href: url,
    target: '_blank',
    rel: 'noopener',
    onclick: (e) => e.stopPropagation(),
  }, label);
}
