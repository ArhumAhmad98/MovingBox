import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { itemTotal, fmtCad } from '../data.js';
import { renderAmazonLink } from '../amazon.js';
import { renderHeader } from '../header.js';
import { renderViewToggle } from '../view-toggle.js';
import { getSort, setSort, sortBy, renderSortControl } from '../sort.js';

// Sort options for the category screen: same as the box screen's item sort,
// but with "box number" in place of "category".
const CATEGORY_SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'quantity', label: 'Quantity' },
  { value: 'boxNumber', label: 'Box #' },
  { value: 'perItemValue', label: 'Item value' },
  { value: 'totalValue', label: 'Total value' },
];

const CATEGORY_SORT_VALUES = {
  name: (entry) => entry.item.name,
  quantity: (entry) => entry.item.quantity,
  boxNumber: (entry) => entry.box.number,
  perItemValue: (entry) => entry.item.perItemValue,
  totalValue: (entry) => itemTotal(entry.item),
};

// ---------- Category screen ----------

// Shows every item that belongs to a category, along with the box it is in.
// Uses the same global tiles/list view mode as the home screen.
export function renderCategory(root) {
  const category = state.view.categoryId;

  const allEntries = [];
  for (const box of state.data.boxes) {
    for (const item of box.items) {
      if (item.category === category) allEntries.push({ box, item });
    }
  }

  const sort = getSort('category');
  const entries = sortBy(allEntries, CATEGORY_SORT_VALUES[sort.key], sort.dir);

  const mode = state.data.settings.viewMode;

  const header = renderHeader({
    title: `Category: ${category}`,
    right: [
      renderViewToggle(),
      entries.length > 0
        ? renderSortControl({ options: CATEGORY_SORT_OPTIONS, key: sort.key, dir: sort.dir, onChange: (key, dir) => setSort('category', key, dir) })
        : null,
    ],
  });

  const main = el('main', { class: 'main' });

  if (entries.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '📦'),
      `No items in the “${category}” category.`));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const entry of entries) grid.append(renderCategoryTile(entry));
    main.append(grid);
  } else {
    const list = el('div', { class: 'box-list' });
    for (const entry of entries) list.append(renderCategoryRow(entry));
    main.append(list);
  }

  root.append(header, main);
}

function renderCategoryTile({ box, item }) {
  const name = renderAmazonLink(item, item.name) || item.name;
  return el('div', { class: 'category-tile', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', { class: 'category-tile-name' }, name),
    // Subtitle shows the box (clickable, jumps to its screen).
    el('button', { class: 'tile-description subtitle-link', title: `View Box ${box.number}`, onclick: (e) => { e.stopPropagation(); navigate({ name: 'box', boxId: box.id }); } }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
    el('div', { class: 'tile-footer' },
      el('span', {}, `Qty ${item.quantity}`),
      el('span', { class: 'tile-per-unit' }, `× ${fmtCad(item.perItemValue)}`),
      el('span', { class: 'tile-total' }, fmtCad(itemTotal(item))),
    ),
  );
}

function renderCategoryRow({ box, item }) {
  return el('div', { class: 'category-row', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, item.name),
      // Subtitle shows the box (clickable, jumps to its screen).
      el('button', { class: 'row-meta subtitle-link', title: `View Box ${box.number}`, onclick: (e) => { e.stopPropagation(); navigate({ name: 'box', boxId: box.id }); } }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
    ),
    el('div', { class: 'item-qty' }, 'Qty ', el('strong', {}, String(item.quantity))),
    el('div', { class: 'item-value' }, fmtCad(itemTotal(item)), el('span', { class: 'item-per-unit' }, `× ${fmtCad(item.perItemValue)}`)),
    renderAmazonLink(item),
  );
}
