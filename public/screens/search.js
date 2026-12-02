import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { itemTotal, fmtCad, boxTotal, getCategories, categoryItemCount, searchBoxes, searchItems } from '../data.js';
import { renderAmazonLink } from '../amazon.js';
import { renderHeader } from '../header.js';

// ---------- Search screen ----------

// Full results screen for the current search query. Results are grouped into
// Boxes / Items / Categories sections, using the same matching as the search
// bar dropdown (boxes by description, items by name or ASIN, categories by
// name). Clicking a result navigates to its detail screen.
export function renderSearch(root) {
  const query = state.view.query;

  const boxResults = searchBoxes(query);
  const itemResults = searchItems(query);
  const categoryResults = getCategories().filter((name) => name.toLowerCase().includes(query));

  const header = renderHeader({
    title: `Search: “${query}”`,
    right: [],
  });

  const main = el('main', { class: 'main' });

  if (boxResults.length === 0 && itemResults.length === 0 && categoryResults.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '🔍'),
      `No results for “${query}”.`));
  } else {
    if (boxResults.length > 0) {
      main.append(renderSearchSection('Boxes', boxResults.map((box) => renderBoxRow(box))));
    }
    if (itemResults.length > 0) {
      main.append(renderSearchSection('Items', itemResults.map(({ box, item }) => renderItemRow({ box, item }))));
    }
    if (categoryResults.length > 0) {
      main.append(renderSearchSection('Categories', categoryResults.map((name) => renderCategoryRow(name))));
    }
  }

  root.append(header, main);
}

function renderSearchSection(title, rows) {
  return el('div', { class: 'search-section' },
    el('div', { class: 'search-section-title' }, title),
    ...rows,
  );
}

function renderBoxRow(box) {
  return el('div', { class: 'search-row', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, box.description || 'No description'),
      el('div', { class: 'row-meta' }, `Box ${box.number}`),
    ),
    el('div', { class: 'row-count' }, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
    el('div', { class: 'row-total' }, fmtCad(boxTotal(box))),
  );
}

function renderItemRow({ box, item }) {
  const name = renderAmazonLink(item, item.name) || item.name;
  return el('div', { class: 'search-row', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, name),
      el('div', { class: 'row-meta' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
    ),
    el('div', { class: 'item-qty' }, 'Qty ', el('strong', {}, String(item.quantity))),
    el('div', { class: 'item-value' }, fmtCad(itemTotal(item)), el('span', { class: 'item-per-unit' }, `× ${fmtCad(item.perItemValue)}`)),
  );
}

function renderCategoryRow(name) {
  const count = categoryItemCount(name);
  return el('div', { class: 'search-row', onclick: () => navigate({ name: 'category', categoryId: name }) },
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, name),
      el('div', { class: 'row-meta' }, `${count} item${count === 1 ? '' : 's'}`),
    ),
  );
}
