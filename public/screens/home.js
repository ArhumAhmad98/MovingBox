import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { boxTotal, fmtCad, getTrackingNumbers } from '../data.js';
import { renderSearchBar } from '../search-bar.js';
import { setViewMode, renderViewToggle } from '../view-toggle.js';
import { getSort, setSort, sortBy, renderSortControl } from '../sort.js';
import { renderMoveControls } from '../moves.js';
import { renderCsvExportControl } from '../csv-export.js';
import { renderThemeToggle } from '../theme.js';
import { deleteBox } from '../actions.js';

// Sort options for the home screen (boxes).
const BOX_SORT_OPTIONS = [
  { value: 'number', label: 'Box #' },
  { value: 'description', label: 'Description' },
  { value: 'itemCount', label: 'Total items' },
  { value: 'totalValue', label: 'Total value' },
];

const BOX_SORT_VALUES = {
  number: (box) => box.number,
  description: (box) => box.description || '',
  itemCount: (box) => box.items.length,
  totalValue: (box) => boxTotal(box),
};

// ---------- Home screen ----------

export function renderHome(root) {
  const mode = state.data.settings.viewMode;
  const sort = getSort('home');
  const boxes = sortBy(state.data.boxes, BOX_SORT_VALUES[sort.key], sort.dir);

  const header = el('header', { class: 'site-header' },
    el('div', { class: 'header-left' },
      el('span', { style: 'font-size:17px;font-weight:700' }, '📦 MovingBox'),
    ),
    el('div', { class: 'header-center' }, renderSearchBar()),
    el('div', { class: 'header-right' },
      renderViewToggle(),
      boxes.length > 0
        ? renderSortControl({ options: BOX_SORT_OPTIONS, key: sort.key, dir: sort.dir, onChange: (key, dir) => setSort('home', key, dir) })
        : null,
      el('button', { class: 'btn btn-primary', onclick: () => navigate({ name: 'newBox' }) }, '+ New Box'),
      el('button', { class: 'btn btn-primary', onclick: () => navigate({ name: 'newTracking' }) }, '+ Add Tracking Number'),
      renderMoveControls(),
      renderCsvExportControl(),
      renderThemeToggle()),
  );

  const main = el('main', { class: 'main' });

  if (boxes.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '📦'),
      'No boxes yet.',
      el('br'),
      'Click “New Box” to get started.'));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const box of boxes) grid.append(renderBoxTile(box));
    main.append(grid);
  } else {
    const list = el('div', { class: 'box-list' });
    for (const box of boxes) list.append(renderBoxRow(box));
    main.append(list);
  }

  root.append(header, main);
}

function renderBoxTile(box) {
  return el('div', { class: 'box-tile', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('button', { class: 'box-delete-btn', title: 'Delete box', onclick: (e) => { e.stopPropagation(); deleteBox(box.id); } }, '🗑️'),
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

function renderBoxRow(box) {
  const trackingNumbers = getTrackingNumbers(box);
  return el('div', { class: 'box-row', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('div', { class: 'row-number-badge' }, String(box.number)),
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, box.description || 'No description'),
      // Tracking numbers are shown in list view only (not on tiles). Each is
      // clickable and jumps to the tracking number's page.
      trackingNumbers.length > 0
        ? el('div', { class: 'row-meta tracking-numbers' },
            trackingNumbers.map((n, i) => [
              i > 0 ? ', ' : null,
              el('button', { class: 'tracking-number-link', title: `View boxes tracked by ${n}`, onclick: () => navigate({ name: 'tracking', trackingNumber: n }) }, n),
            ]).flat())
        : null,
    ),
    el('div', { class: 'row-count' }, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
    el('div', { class: 'row-total' }, fmtCad(boxTotal(box))),
    el('button', { class: 'box-delete-btn', title: 'Delete box', onclick: (e) => { e.stopPropagation(); deleteBox(box.id); } }, '🗑️'),
  );
}
