import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate, goToHome } from '../navigation.js';
import { getBox, boxTotal, fmtCad, itemTotal } from '../data.js';
import { renderAmazonLink } from '../amazon.js';
import { renderHeader } from '../header.js';
import { setViewMode, renderViewToggle } from '../view-toggle.js';
import { getSort, setSort, sortBy, renderSortControl } from '../sort.js';
import { deleteItem, deleteBox, addTrackingNumber, removeTrackingNumber } from '../actions.js';
import { getTrackingNumbers } from '../data.js';
import { api } from '../api.js';
import { showToast } from '../toast.js';
import { render } from '../router.js';

// Sort options for the items on a box.
const ITEM_SORT_OPTIONS = [
  { value: 'name', label: 'Name' },
  { value: 'quantity', label: 'Quantity' },
  { value: 'category', label: 'Category' },
  { value: 'perItemValue', label: 'Item value' },
  { value: 'totalValue', label: 'Total value' },
];

const ITEM_SORT_VALUES = {
  name: (item) => item.name,
  quantity: (item) => item.quantity,
  category: (item) => item.category || '',
  perItemValue: (item) => item.perItemValue,
  totalValue: (item) => itemTotal(item),
};

// ---------- Box detail screen ----------

export function renderBox(root) {
  const box = getBox(state.view.boxId);
  if (!box) return goToHome();

  const header = renderHeader({
    title: `Box ${box.number}${box.description ? ' — ' + box.description : ''}`,
    right: el('button', { class: 'btn btn-primary', onclick: () => navigate({ name: 'newItem', boxId: box.id }) }, '+ Add Item'),
  });

  const main = el('main', { class: 'main' });

  // --- Box info card (editable) ---
  const numberInput = el('input', { type: 'number', min: '1', step: '1', value: String(box.number) });
  const descInput = el('input', { type: 'text', placeholder: 'Describe this box (optional)', value: box.description });
  const errorEl = el('div', { class: 'error-text' });

  main.append(el('section', { class: 'box-info-card' },
    el('h2', { class: 'card-title' }, `Edit Box ${box.number}`),
    el('div', { class: 'form-row' },
      el('div', { class: 'form-field' }, el('label', {}, 'Number *'), numberInput, errorEl),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
    ),
    el('div', { style: 'margin-top: 16px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => saveBox(box.id, numberInput, descInput, errorEl) }, 'Save box'),
      el('button', { class: 'btn btn-danger', onclick: () => deleteBox(box.id) }, 'Delete box'),
    ),
  ));

  // --- Tracking numbers section ---
  main.append(renderTrackingNumbersSection(box));

  // --- Items section ---
  main.append(renderItemsSection(box));

  root.append(header, main);
}

function renderTrackingNumbersSection(box) {
  const numbers = getTrackingNumbers(box);
  const input = el('input', { type: 'text', placeholder: 'Add a tracking number (optional)' });
  const errorEl = el('div', { class: 'error-text' });

  const section = el('section', { class: 'tracking-section' },
    el('div', { class: 'section-header' },
      el('span', { class: 'section-title' }, `Tracking numbers (${numbers.length})`),
    ),
    el('div', { class: 'form-row' },
      el('div', { class: 'form-field' }, input, errorEl),
      el('div', { style: 'align-self:flex-end' },
        el('button', { class: 'btn btn-primary', onclick: () => addTrackingNumber(box.id, input.value) }, 'Add')),
    ),
  );

  if (numbers.length > 0) {
    const list = el('div', { class: 'tracking-list' });
    for (const n of numbers) {
      list.append(el('div', { class: 'tracking-row' },
        // Clickable: jumps to the tracking number's page, which lists every
        // box that tracks this number.
        el('button', { class: 'tracking-number tracking-number-link', title: `View boxes tracked by ${n}`, onclick: () => navigate({ name: 'tracking', trackingNumber: n }) }, n),
        el('button', { class: 'btn btn-danger', title: 'Remove tracking number', onclick: () => removeTrackingNumber(box.id, n) }, 'Remove'),
      ));
    }
    section.append(list);
  } else {
    section.append(el('div', { class: 'tracking-empty' }, 'No tracking numbers yet.'));
  }
  return section;
}

async function saveBox(boxId, numberInput, descInput, errorEl) {
  const number = Number(numberInput.value);
  if (!Number.isInteger(number) || number < 1) {
    errorEl.textContent = 'Box number must be a whole number of at least 1.';
    return;
  }
  try {
    await api(`/api/boxes/${boxId}`, 'PUT', { number, description: descInput.value.trim() });
    const box = getBox(boxId);
    box.number = number;
    box.description = descInput.value.trim();
    showToast('Box saved');
    render();
  } catch (err) {
    errorEl.textContent = err.message;
  }
}

function renderItemsSection(box) {
  const mode = state.data.settings.viewMode;
  const sort = getSort('box');
  const items = sortBy(box.items, ITEM_SORT_VALUES[sort.key], sort.dir);

  const section = el('section', { class: 'items-section' },
    el('div', { class: 'section-header' },
      el('div', { class: 'section-title-group' },
        el('span', { class: 'section-title' }, `Items (${box.items.length})`),
        renderViewToggle(),
        items.length > 0
          ? renderSortControl({ options: ITEM_SORT_OPTIONS, key: sort.key, dir: sort.dir, onChange: (key, dir) => setSort('box', key, dir) })
          : null,
      ),
      el('span', { style: 'font-size:14px;color:var(--text-muted)' }, `Total: ${fmtCad(boxTotal(box))}`),
    ),
  );

  if (items.length === 0) {
    section.append(el('div', { class: 'empty-state' },
      'No items in this box yet.', el('br'), 'Click “Add Item” to add some.'));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const item of items) grid.append(renderItemTile(box, item));
    section.append(grid);
  } else {
    const list = el('div', { class: 'item-list' });
    for (const item of items) list.append(renderItemRow(box, item));
    section.append(list);
  }
  return section;
}

function renderItemRow(box, item) {
  return el('div', { class: 'item-row', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', {},
      el('div', { class: 'item-name' }, item.name),
      item.category
        ? el('button', { class: 'item-category subtitle-link', title: `View "${item.category}" category`, onclick: (e) => { e.stopPropagation(); navigate({ name: 'category', categoryId: item.category }); } }, item.category)
        : null,
      item.description ? el('div', { class: 'item-desc' }, item.description) : null,
    ),
    renderAmazonLink(item),
    el('div', { class: 'item-qty' }, 'Qty ', el('strong', {}, String(item.quantity))),
    el('div', { class: 'item-value' }, fmtCad(itemTotal(item)), el('span', { class: 'item-per-unit' }, `× ${fmtCad(item.perItemValue)}`)),
    el('div', { class: 'item-actions' },
      el('button', { class: 'btn btn-danger', title: 'Delete item', onclick: (e) => { e.stopPropagation(); deleteItem(box.id, item.id); } }, 'Delete'),
    ),
  );
}

// Item tile for the box screen's items section. Mirrors the category tiles,
// but shows the item's category instead of its box (the box is already known
// here). Falls back to the description when an item has no category.
function renderItemTile(box, item) {
  const name = renderAmazonLink(item, item.name) || item.name;
  return el('div', { class: 'item-tile', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('button', { class: 'box-delete-btn', title: 'Delete item', onclick: (e) => { e.stopPropagation(); deleteItem(box.id, item.id); } }, '🗑️'),
    el('div', { class: 'item-tile-name' }, name),
    // Subtitle shows the category (clickable, jumps to its screen) or falls
    // back to the description when the item has no category.
    item.category
      ? el('button', { class: 'tile-description subtitle-link', title: `View "${item.category}" category`, onclick: (e) => { e.stopPropagation(); navigate({ name: 'category', categoryId: item.category }); } }, item.category)
      : el('div', { class: 'tile-description' }, item.description || ''),
    el('div', { class: 'tile-footer' },
      el('span', {}, `Qty ${item.quantity}`),
      el('span', { class: 'tile-per-unit' }, `× ${fmtCad(item.perItemValue)}`),
      el('span', { class: 'tile-total' }, fmtCad(itemTotal(item))),
    ),
  );
}
