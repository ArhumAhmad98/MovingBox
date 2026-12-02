import { state } from './state.js';
import { el } from './dom.js';
import { navigate } from './navigation.js';
import { getCategories, categoryItemCount } from './data.js';

// ---------- Search bar (centre of the navbar) ----------

export function renderSearchBar() {
  const bar = el('div', { class: 'search-bar' });
  const iconBtn = el('button', {
    class: 'icon-btn search-icon-btn',
    title: 'Search boxes, items, categories, or ASIN',
    onclick: () => expandSearch(bar),
  }, '🔍');
  const input = el('input', {
    type: 'text',
    placeholder: 'Search boxes, items, categories or ASIN…',
    autocomplete: 'off',
  });
  const clearBtn = el('button', {
    class: 'icon-btn search-clear-btn',
    title: 'Clear search',
    onclick: () => {
      input.value = '';
      syncHasText(bar, input);
      updateSearchResults(input, bar);
    },
  }, '×');
  const dropdown = el('div', { class: 'search-dropdown' });

  bar.append(iconBtn, input, clearBtn, dropdown);

  let debounceTimer = null;
  input.addEventListener('input', () => {
    syncHasText(bar, input);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => updateSearchResults(input, bar), 150);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') collapseSearch(bar);
  });

  return bar;
}

// Keep the .has-text class (which controls the × button) in sync with the
// input value. Needed for programmatic changes too, since those don't fire
// the 'input' event.
export function syncHasText(bar, input) {
  bar.classList.toggle('has-text', input.value.trim() !== '');
}

export function expandSearch(bar) {
  if (bar.classList.contains('expanded')) return;
  bar.classList.add('expanded');
  const input = bar.querySelector('input');
  if (input) input.focus();
  // Re-show results for a query that was left behind when collapsed.
  updateSearchResults(input, bar);
}

export function collapseSearch(bar) {
  if (!bar || !bar.classList.contains('expanded')) return;
  bar.classList.remove('expanded');
  const input = bar.querySelector('input');
  if (input) input.blur();
  // Hide the dropdown immediately; the query text is kept so reopening
  // restores the previous results.
  const dropdown = bar.querySelector('.search-dropdown');
  if (dropdown) {
    dropdown.classList.remove('visible');
    dropdown.innerHTML = '';
  }
}

// Boxes match on their description only (the number is not searchable).
function searchBoxes(query) {
  return state.data.boxes.filter((box) => box.description.toLowerCase().includes(query));
}

// Every (box, item) entry is its own result, so the same item stored in
// multiple boxes shows up once per box.
function searchItems(query) {
  const results = [];
  for (const box of state.data.boxes) {
    for (const item of box.items) {
      if (item.name.toLowerCase().includes(query) || item.asin.toLowerCase().includes(query)) {
        results.push({ box, item });
      }
    }
  }
  return results;
}

export function updateSearchResults(input, bar) {
  const query = input.value.trim().toLowerCase();
  const dropdown = bar.querySelector('.search-dropdown');
  if (!dropdown) return;
  if (query === '') {
    dropdown.innerHTML = '';
    dropdown.classList.remove('visible');
    return;
  }
  const boxResults = searchBoxes(query);
  const itemResults = searchItems(query);
  const categoryResults = getCategories().filter((name) => name.toLowerCase().includes(query));

  dropdown.innerHTML = '';
  if (boxResults.length === 0 && itemResults.length === 0 && categoryResults.length === 0) {
    dropdown.append(el('div', { class: 'search-result-empty' }, 'No results found'));
  } else {
    if (boxResults.length > 0) {
      dropdown.append(el('div', { class: 'search-result-section' }, 'Boxes'));
      for (const box of boxResults) {
        const row = el('div', {
          class: 'search-result',
          onclick: () => navigate({ name: 'box', boxId: box.id }),
        },
          el('div', { class: 'search-result-name' }, box.description),
          el('div', { class: 'search-result-box' }, `Box ${box.number}`),
        );
        dropdown.append(row);
      }
    }
    if (itemResults.length > 0) {
      dropdown.append(el('div', { class: 'search-result-section' }, 'Items'));
      for (const { box, item } of itemResults) {
        const row = el('div', {
          class: 'search-result',
          onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }),
        },
          el('div', { class: 'search-result-name' }, item.name),
          el('div', { class: 'search-result-box' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`),
        );
        dropdown.append(row);
      }
    }
    if (categoryResults.length > 0) {
      dropdown.append(el('div', { class: 'search-result-section' }, 'Categories'));
      for (const name of categoryResults) {
        const count = categoryItemCount(name);
        const row = el('div', {
          class: 'search-result',
          onclick: () => navigate({ name: 'category', categoryId: name }),
        },
          el('div', { class: 'search-result-name' }, name),
          el('div', { class: 'search-result-box' }, `${count} item${count === 1 ? '' : 's'}`),
        );
        dropdown.append(row);
      }
    }
  }
  dropdown.classList.add('visible');
}
