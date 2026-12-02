import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { itemTotal, fmtCad } from '../data.js';
import { renderHeader } from '../header.js';
import { renderViewToggle } from '../view-toggle.js';

// ---------- Category screen ----------

// Shows every item that belongs to a category, along with the box it is in.
// Uses the same global tiles/list view mode as the home screen.
export function renderCategory(root) {
  const category = state.view.categoryId;

  const entries = [];
  for (const box of state.data.boxes) {
    for (const item of box.items) {
      if (item.category === category) entries.push({ box, item });
    }
  }

  const mode = state.data.settings.viewMode;

  const header = renderHeader({
    title: `Category: ${category}`,
    right: renderViewToggle(),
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
  return el('div', { class: 'category-tile', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', { class: 'category-tile-name' }, item.name),
    el('div', { class: 'tile-description' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
    el('div', { class: 'tile-footer' },
      el('span', {}, `Qty ${item.quantity}`),
      el('span', { class: 'tile-total' }, fmtCad(itemTotal(item))),
    ),
  );
}

function renderCategoryRow({ box, item }) {
  return el('div', { class: 'category-row', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, item.name),
      el('div', { class: 'row-meta' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
    ),
    el('div', { class: 'row-total' }, fmtCad(itemTotal(item))),
  );
}
