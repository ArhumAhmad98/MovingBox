import { state } from '../state.js';
import { el } from '../dom.js';
import { navigate } from '../navigation.js';
import { boxTotal, fmtCad } from '../data.js';
import { renderSearchBar } from '../search-bar.js';
import { setViewMode, renderViewToggle } from '../view-toggle.js';
import { renderMoveControls } from '../moves.js';
import { renderThemeToggle } from '../theme.js';
import { deleteBox } from '../actions.js';

// ---------- Home screen ----------

export function renderHome(root) {
  const mode = state.data.settings.viewMode;

  const header = el('header', { class: 'site-header' },
    el('div', { class: 'header-left' },
      el('span', { style: 'font-size:17px;font-weight:700' }, '📦 MovingBox'),
    ),
    el('div', { class: 'header-center' }, renderSearchBar()),
    el('div', { class: 'header-right' },
      renderViewToggle(),
      el('button', { class: 'btn btn-primary', onclick: () => navigate({ name: 'newBox' }) }, '+ New Box'),
      renderMoveControls(),
      renderThemeToggle()),
  );

  const main = el('main', { class: 'main' });

  if (state.data.boxes.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '📦'),
      'No boxes yet.',
      el('br'),
      'Click “New Box” to get started.'));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const box of state.data.boxes) grid.append(renderBoxTile(box));
    main.append(grid);
  } else {
    const list = el('div', { class: 'box-list' });
    for (const box of state.data.boxes) list.append(renderBoxRow(box));
    main.append(list);
  }

  root.append(header, main);
}

function renderBoxTile(box) {
  return el('div', { class: 'box-tile', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('button', { class: 'box-delete-btn', title: 'Delete box', onclick: (e) => { e.stopPropagation(); deleteBox(box.id); } }, '🗑️'),
    el('div', { class: 'tile-number' }, `Box ${box.number}`),
    el('div', { class: 'tile-description' }, box.description || 'No description'),
    el('div', { class: 'tile-footer' },
      el('span', {}, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
      el('span', { class: 'tile-total' }, fmtCad(boxTotal(box))),
    ),
  );
}

function renderBoxRow(box) {
  return el('div', { class: 'box-row', onclick: () => navigate({ name: 'box', boxId: box.id }) },
    el('div', { class: 'row-number-badge' }, String(box.number)),
    el('div', { class: 'row-main' },
      el('div', { class: 'row-name' }, `Box ${box.number}`),
      el('div', { class: 'row-meta' }, box.description || 'No description'),
    ),
    el('div', { class: 'row-total' }, fmtCad(boxTotal(box))),
    el('button', { class: 'box-delete-btn', title: 'Delete box', onclick: (e) => { e.stopPropagation(); deleteBox(box.id); } }, '🗑️'),
  );
}
