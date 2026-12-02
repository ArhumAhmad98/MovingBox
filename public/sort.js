import { state } from './state.js';
import { el } from './dom.js';
import { render } from './router.js';

// ---------- Sorting (per-screen, in-memory only) ----------
//
// The sort selection is a session convenience: it lives in `state.sort` and
// resets to the default on reload — it is not persisted to data.json.

export function getSort(screen) {
  return state.sort[screen];
}

export function setSort(screen, key, dir) {
  const sort = state.sort[screen];
  if (key !== undefined) sort.key = key;
  if (dir !== undefined) sort.dir = dir;
  render();
}

// Compare two sort values: numbers compare numerically, everything else as text.
export function compareValues(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b));
}

// Return a new array sorted by getValue(item); dir is 'asc' or 'desc'.
export function sortBy(items, getValue, dir) {
  const factor = dir === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => compareValues(getValue(a), getValue(b)) * factor);
}

// Sort control: a dropdown of sort options plus an asc/desc toggle button.
export function renderSortControl({ options, key, dir, onChange }) {
  const select = el('select', { class: 'sort-select', onchange: (e) => onChange(e.target.value, undefined) },
    options.map((o) => el('option', { value: o.value, selected: o.value === key }, o.label)));
  const toggle = el('button', {
    class: 'sort-dir-btn',
    title: dir === 'asc' ? 'Sort descending' : 'Sort ascending',
    onclick: () => onChange(undefined, dir === 'asc' ? 'desc' : 'asc'),
  }, dir === 'asc' ? '↑' : '↓');
  return el('div', { class: 'sort-control' }, select, toggle);
}
