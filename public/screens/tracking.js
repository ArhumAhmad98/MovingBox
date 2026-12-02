import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { boxTotal, fmtCad, getBoxesByTrackingNumber } from '../data.js';
import { renderHeader } from '../header.js';
import { renderViewToggle } from '../view-toggle.js';
import { getSort, setSort, sortBy, renderSortControl } from '../sort.js';

// Sort options for the tracking number screen: same as the home screen's box sort.
const TRACKING_SORT_OPTIONS = [
  { value: 'number', label: 'Box #' },
  { value: 'description', label: 'Description' },
  { value: 'itemCount', label: 'Total items' },
  { value: 'totalValue', label: 'Total value' },
];

const TRACKING_SORT_VALUES = {
  number: (box) => box.number,
  description: (box) => box.description || '',
  itemCount: (box) => box.items.length,
  totalValue: (box) => boxTotal(box),
};

// ---------- Tracking number screen ----------

// Shows every box that tracks a given tracking number. Clicking a box jumps to its page.
// Uses the same global tiles/list view mode as the home screen.
export function renderTracking(root) {
  const number = state.view.trackingNumber;
  const boxes = getBoxesByTrackingNumber(number);

  const sort = getSort('tracking');
  const sorted = sortBy(boxes, TRACKING_SORT_VALUES[sort.key], sort.dir);
  const mode = state.data.settings.viewMode;

  const header = renderHeader({
    title: `Tracking number: ${number}`,
    right: [
      renderViewToggle(),
      boxes.length > 0
        ? renderSortControl({ options: TRACKING_SORT_OPTIONS, key: sort.key, dir: sort.dir, onChange: (key, dir) => setSort('tracking', key, dir) })
        : null,
    ],
  });

  const main = el('main', { class: 'main' });

  if (boxes.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '📦'),
      `No boxes track the number “${number}”.`));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const box of sorted) grid.append(renderTrackingTile(box));
    main.append(grid);
  } else {
    const list = el('div', { class: 'box-list' });
    for (const box of sorted) list.append(renderTrackingRow(box));
    main.append(list);
  }

  root.append(header, main);
}

function renderTrackingTile(box) {
  return el('div', { class: 'box-tile', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('div', { class: 'tile-header' },
      el('div', { class: 'tile-number' }, String(box.number)),
      el('div', { class: 'tile-description' }, box.description || 'No description'),
    ),
    el('div', { class: 'tile-footer' },
      el('span', {}, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
      el('span', { class: 'tile-total' }, fmtCad(boxTotal(box))),
    ),
  );
}

function renderTrackingRow(box) {
  return el('div', { class: 'box-row', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('div', { class: 'row-number-badge' }, String(box.number)),
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, box.description || 'No description'),
    ),
    el('div', { class: 'row-count' }, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
    el('div', { class: 'row-total' }, fmtCad(boxTotal(box))),
  );
}
