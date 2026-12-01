'use strict';

/* ------------------------------------------------------------------ */
/* MovingBox — client app (vanilla JS, no build step)                  */
/* ------------------------------------------------------------------ */

// ---------- State ----------

let data = null; // { settings: { viewMode }, boxes: [...] }
let view = { name: 'home' }; // {name:'box', boxId} | {name:'item', boxId, itemId} | {name:'newBox'} | {name:'newItem', boxId}
const historyStack = [];

// ---------- DOM helpers ----------

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'onclick') node.addEventListener('click', value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

// ---------- API ----------

async function api(path, method, body) {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch (e) { /* empty body */ }
  if (!res.ok) throw new Error((json && json.error) || `Request failed (${res.status})`);
  return json;
}

// ---------- Data helpers ----------

function getBox(id) { return data.boxes.find((b) => b.id === id); }
function getItem(boxId, itemId) {
  const box = getBox(boxId);
  return box ? box.items.find((i) => i.id === itemId) : null;
}

// Categories are derived from the items that use them (no separate entity),
// so a category only exists while at least one item references it.
function getCategories() {
  const names = new Set();
  for (const box of data.boxes) {
    for (const item of box.items) {
      if (item.category) names.add(item.category);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

function categoryItemCount(name) {
  let count = 0;
  for (const box of data.boxes) {
    for (const item of box.items) {
      if (item.category === name) count++;
    }
  }
  return count;
}
function itemTotal(item) {
  return Math.round(item.quantity * item.perItemValue * 100) / 100;
}
function boxTotal(box) {
  return Math.round(box.items.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100;
}

const CAD_FORMAT = new Intl.NumberFormat('ca-CA', { style: 'currency', currency: 'CAD' });
function fmtCad(value) { return CAD_FORMAT.format(Number(value) || 0); }

// ---------- Navigation ----------

function sameView(a, b) {
  if (a.name !== b.name) return false;
  if (a.name === 'home') return true;
  if (a.name === 'category') return a.categoryId === b.categoryId;
  return a.boxId === b.boxId && a.itemId === b.itemId;
}

function navigate(next) {
  if (sameView(view, next)) return;
  historyStack.push(view);
  view = next;
  render();
}

function goBack() {
  const prev = historyStack.pop();
  if (!prev) return;
  view = prev;
  render();
}

function goToHome() {
  historyStack.length = 0;
  view = { name: 'home' };
  render();
}

// ---------- Toast ----------

let toastTimer = null;
function showToast(msg, isError = false) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = el('div', { class: 'toast' + (isError ? ' error' : ''), onclick: () => t.remove() }, msg);
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2500);
}

// ---------- Header ----------

function renderHeader({ title, right }) {
  return el('header', { class: 'site-header' },
    el('div', { class: 'header-left' },
      el('button', { class: 'home-btn', title: 'Go to home screen', onclick: goToHome },
        el('span', { class: 'home-btn-emoji' }, '🏠'),
        el('span', { class: 'home-btn-label' }, 'Home'),
      ),
      historyStack.length > 0
        ? el('button', { class: 'icon-btn', title: 'Back', onclick: goBack }, '←')
        : null,
      // Title moved next to the back arrow so the search bar can own the centre.
      title ? el('span', { class: 'header-title' }, title) : null,
    ),
    el('div', { class: 'header-center' }, renderSearchBar()),
    el('div', { class: 'header-right' }, right || el('div'), renderMoveControls(), renderThemeToggle()),
  );
}

// ---------- Home screen ----------

function renderHome(root) {
  const mode = data.settings.viewMode;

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

  if (data.boxes.length === 0) {
    main.append(el('div', { class: 'empty-state' },
      el('div', { class: 'big' }, '📦'),
      'No boxes yet.',
      el('br'),
      'Click “New Box” to get started.'));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const box of data.boxes) grid.append(renderBoxTile(box));
    main.append(grid);
  } else {
    const list = el('div', { class: 'box-list' });
    for (const box of data.boxes) list.append(renderBoxRow(box));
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

async function setViewMode(mode) {
  if (data.settings.viewMode === mode) return;
  data.settings.viewMode = mode;
  try {
    await api('/api/settings', 'PUT', { viewMode: mode });
  } catch (err) {
    showToast(err.message, true);
  }
  render();
}

// Shared Tiles/List toggle used by the home, category, and box screens.
function renderViewToggle() {
  const mode = data.settings.viewMode;
  return el('div', { class: 'view-toggle' },
    el('button', { class: mode === 'tiles' ? 'active' : '', onclick: () => setViewMode('tiles') }, 'Tiles'),
    el('button', { class: mode === 'list' ? 'active' : '', onclick: () => setViewMode('list') }, 'List'));
}

// ---------- Search bar (centre of the navbar) ----------

function renderSearchBar() {
  const bar = el('div', { class: 'search-bar' });
  const iconBtn = el('button', {
    class: 'icon-btn search-icon-btn',
    title: 'Search items, categories, or ASIN',
    onclick: () => expandSearch(bar),
  }, '🔍');
  const input = el('input', {
    type: 'text',
    placeholder: 'Search items, categories or ASIN…',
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
function syncHasText(bar, input) {
  bar.classList.toggle('has-text', input.value.trim() !== '');
}

function expandSearch(bar) {
  if (bar.classList.contains('expanded')) return;
  bar.classList.add('expanded');
  const input = bar.querySelector('input');
  if (input) input.focus();
  // Re-show results for a query that was left behind when collapsed.
  updateSearchResults(input, bar);
}

function collapseSearch(bar) {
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

// Every (box, item) entry is its own result, so the same item stored in
// multiple boxes shows up once per box.
function searchItems(query) {
  const results = [];
  for (const box of data.boxes) {
    for (const item of box.items) {
      if (item.name.toLowerCase().includes(query) || item.asin.toLowerCase().includes(query)) {
        results.push({ box, item });
      }
    }
  }
  return results;
}

function updateSearchResults(input, bar) {
  const query = input.value.trim().toLowerCase();
  const dropdown = bar.querySelector('.search-dropdown');
  if (!dropdown) return;
  if (query === '') {
    dropdown.innerHTML = '';
    dropdown.classList.remove('visible');
    return;
  }
  const itemResults = searchItems(query);
  const categoryResults = getCategories().filter((name) => name.toLowerCase().includes(query));

  dropdown.innerHTML = '';
  if (itemResults.length === 0 && categoryResults.length === 0) {
    dropdown.append(el('div', { class: 'search-result-empty' }, 'No results found'));
  } else {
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

// ---------- Theme ----------

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('movingbox-theme', theme); } catch (e) { /* storage unavailable */ }
}

function renderThemeToggle() {
  const dark = data.settings.theme === 'dark';
  return el('button', {
    class: 'icon-btn theme-toggle',
    title: dark ? 'Switch to light mode' : 'Switch to dark mode',
    // Read the current state at click time so the button never goes stale.
    onclick: () => setTheme(data.settings.theme === 'dark' ? 'light' : 'dark'),
  }, dark ? '☀️' : '🌙');
}

async function setTheme(theme) {
  if (data.settings.theme === theme) return;
  data.settings.theme = theme;
  applyTheme(theme);
  // Update the icon in place instead of re-rendering, so unsaved form input is kept.
  const btn = document.querySelector('.theme-toggle');
  if (btn) {
    btn.textContent = theme === 'dark' ? '☀️' : '🌙';
    btn.title = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
  }
  try {
    await api('/api/settings', 'PUT', { theme });
  } catch (err) {
    showToast(err.message, true);
  }
}

// ---------- Box detail screen ----------

function renderBox(root) {
  const box = getBox(view.boxId);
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

  // --- Items section ---
  main.append(renderItemsSection(box));

  root.append(header, main);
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
  const mode = data.settings.viewMode;
  const section = el('section', { class: 'items-section' },
    el('div', { class: 'section-header' },
      el('div', { class: 'section-title-group' },
        el('span', { class: 'section-title' }, `Items (${box.items.length})`),
        renderViewToggle(),
      ),
      el('span', { style: 'font-size:14px;color:var(--text-muted)' }, `Total: ${fmtCad(boxTotal(box))}`),
    ),
  );

  if (box.items.length === 0) {
    section.append(el('div', { class: 'empty-state' },
      'No items in this box yet.', el('br'), 'Click “Add Item” to add some.'));
  } else if (mode === 'tiles') {
    const grid = el('div', { class: 'box-grid' });
    for (const item of box.items) grid.append(renderItemTile(box, item));
    section.append(grid);
  } else {
    const list = el('div', { class: 'item-list' });
    for (const item of box.items) list.append(renderItemRow(box, item));
    section.append(list);
  }
  return section;
}

function renderItemRow(box, item) {
  return el('div', { class: 'item-row', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('div', {},
      el('div', { class: 'item-name' }, item.name),
      item.description ? el('div', { class: 'item-desc' }, item.description) : null,
    ),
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
  return el('div', { class: 'item-tile', onclick: () => navigate({ name: 'item', boxId: box.id, itemId: item.id }) },
    el('button', { class: 'box-delete-btn', title: 'Delete item', onclick: (e) => { e.stopPropagation(); deleteItem(box.id, item.id); } }, '🗑️'),
    el('div', { class: 'item-tile-name' }, item.name),
    el('div', { class: 'tile-description' }, item.category || item.description || ''),
    el('div', { class: 'tile-footer' },
      el('span', {}, `Qty ${item.quantity}`),
      el('span', { class: 'tile-total' }, fmtCad(itemTotal(item))),
    ),
  );
}

// ---------- Item detail screen ----------

function renderItem(root) {
  const box = getBox(view.boxId);
  const item = box ? getItem(box.id, view.itemId) : null;
  if (!item) return goToHome();

  const header = renderHeader({ title: `Edit “${item.name}”` });

  const main = el('main', { class: 'main' });

  // Context chips: click the box to jump to that box's screen, or the
  // category to jump to its screen (only shown when the item has one).
  const contextRow = el('div', { class: 'item-context' },
    el('button', {
      class: 'context-chip',
      title: `View Box ${box.number}`,
      onclick: () => navigate({ name: 'box', boxId: box.id }),
    }, '📦', el('span', { class: 'context-chip-label' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`)),
    item.category
      ? el('button', {
          class: 'context-chip',
          title: `View “${item.category}” category`,
          onclick: () => navigate({ name: 'category', categoryId: item.category }),
        }, '🏷️', el('span', { class: 'context-chip-label' }, item.category))
      : null,
  );

  const nameInput = el('input', { type: 'text', value: item.name });
  const categoryField = el('div', { class: 'form-field' }, el('label', {}, 'Category'));
  const categoryInput = renderCategoryField(categoryField, item.category);
  const qtyInput = el('input', { type: 'number', min: '1', step: '1', value: String(item.quantity) });
  const valInput = el('input', { type: 'number', min: '0', step: '0.01', value: String(item.perItemValue) });
  const descInput = el('input', { type: 'text', placeholder: 'Description (optional)', value: item.description });
  const asinInput = el('input', { type: 'text', placeholder: 'Amazon ASIN (optional)', value: item.asin });
  const totalDisplay = el('div', { class: 'total-value-display' }, fmtCad(itemTotal(item)));
  const errorEl = el('div', { class: 'error-text' });

  const { stepQty } = wireQuantityStepper(qtyInput, valInput, totalDisplay);

  main.append(el('section', { class: 'item-card' },
    el('h2', { class: 'card-title' }, 'Edit Item'),
    contextRow,
    el('div', { class: 'item-detail-grid' },
      el('div', { class: 'form-field' }, el('label', {}, 'Name *'), nameInput),
      categoryField,
      el('div', { class: 'form-field' }, el('label', {}, 'Quantity *'),
        el('div', { class: 'quantity-stepper' },
          el('button', { class: 'step-btn', title: 'Decrease quantity by 1', onclick: () => stepQty(-1) }, '−'),
          qtyInput,
          el('button', { class: 'step-btn', title: 'Increase quantity by 1', onclick: () => stepQty(1) }, '+'),
        )),
      el('div', { class: 'form-field' }, el('label', {}, 'Per-item value (CAD) *'), valInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Total value (auto)'), totalDisplay),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Amazon ASIN'), asinInput),
    ),
    errorEl,
    el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => saveItem(box.id, item.id, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) }, 'Save item'),
      el('button', { class: 'btn btn-danger', onclick: () => deleteItem(box.id, item.id) }, 'Delete item'),
    ),
  ));

  root.append(header, main);
}

async function saveItem(boxId, itemId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) {
  const name = nameInput.value.trim();
  const category = categoryInput.value.trim();
  const quantity = Number(qtyInput.value);
  const perItemValue = Number(valInput.value);

  if (name === '') return setFieldError(errorEl, 'Name is required.');
  if (!Number.isInteger(quantity) || quantity < 1) return setFieldError(errorEl, 'Quantity must be a whole number of at least 1.');
  if (isNaN(perItemValue) || perItemValue < 0) return setFieldError(errorEl, 'Per-item value must be $0 or more.');

  try {
    await api(`/api/boxes/${boxId}/items/${itemId}`, 'PUT', {
      name, category, quantity, perItemValue, description: descInput.value.trim(), asin: asinInput.value.trim(),
    });
    const item = getItem(boxId, itemId);
    item.name = name;
    item.category = category;
    item.quantity = quantity;
    item.perItemValue = perItemValue;
    item.description = descInput.value.trim();
    item.asin = asinInput.value.trim();
    showToast('Item saved');
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}

// ---------- Category screen ----------

// Shows every item that belongs to a category, along with the box it is in.
// Uses the same global tiles/list view mode as the home screen.
function renderCategory(root) {
  const category = view.categoryId;

  const entries = [];
  for (const box of data.boxes) {
    for (const item of box.items) {
      if (item.category === category) entries.push({ box, item });
    }
  }

  const mode = data.settings.viewMode;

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

// ---------- New box screen ----------

function renderNewBox(root) {
  const numbers = data.boxes.map((b) => Number(b.number)).filter(Number.isInteger);
  const defaultNumber = numbers.length ? Math.max(...numbers) + 1 : 1;

  const header = renderHeader({ title: 'New Box' });
  const main = el('main', { class: 'main' });

  const numberInput = el('input', { type: 'number', min: '1', step: '1', value: String(defaultNumber) });
  const descInput = el('input', { type: 'text', placeholder: 'Describe this box (optional)' });
  const errorEl = el('div', { class: 'error-text' });

  main.append(el('section', { class: 'box-info-card' },
    el('h2', { class: 'card-title' }, 'Create a new box'),
    el('div', { class: 'form-row' },
      el('div', { class: 'form-field' }, el('label', {}, 'Number *'), numberInput, errorEl),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
    ),
    el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => createBox(numberInput, descInput, errorEl) }, 'Create box'),
      el('button', { class: 'btn btn-secondary', onclick: goBack }, 'Cancel'),
    ),
  ));

  root.append(header, main);
}

async function createBox(numberInput, descInput, errorEl) {
  const number = Number(numberInput.value);
  if (!Number.isInteger(number) || number < 1) return setFieldError(errorEl, 'Box number must be a whole number of at least 1.');
  try {
    const box = await api('/api/boxes', 'POST', { number, description: descInput.value.trim() });
    data.boxes.push(box);
    showToast('Box created');
    // Go straight to the new box's screen. History stays [home], so Back returns home.
    view = { name: 'box', boxId: box.id };
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}

// ---------- New item screen ----------

function renderNewItem(root) {
  const header = renderHeader({ title: 'New Item' });
  const main = el('main', { class: 'main' });

  const nameInput = el('input', { type: 'text', placeholder: 'Item name (required)' });
  const categoryField = el('div', { class: 'form-field' }, el('label', {}, 'Category'));
  const categoryInput = renderCategoryField(categoryField, '');
  const qtyInput = el('input', { type: 'number', min: '1', step: '1', value: '1' });
  const valInput = el('input', { type: 'number', min: '0', step: '0.01', value: '0' });
  const descInput = el('input', { type: 'text', placeholder: 'Description (optional)' });
  const asinInput = el('input', { type: 'text', placeholder: 'Amazon ASIN (optional)' });
  const totalDisplay = el('div', { class: 'total-value-display' }, fmtCad(0));
  const errorEl = el('div', { class: 'error-text' });

  const { stepQty } = wireQuantityStepper(qtyInput, valInput, totalDisplay);

  main.append(el('section', { class: 'item-card' },
    el('h2', { class: 'card-title' }, 'Create a new item'),
    el('div', { class: 'item-detail-grid' },
      el('div', { class: 'form-field' }, el('label', {}, 'Name *'), nameInput),
      categoryField,
      el('div', { class: 'form-field' }, el('label', {}, 'Quantity *'),
        el('div', { class: 'quantity-stepper' },
          el('button', { class: 'step-btn', title: 'Decrease quantity by 1', onclick: () => stepQty(-1) }, '−'),
          qtyInput,
          el('button', { class: 'step-btn', title: 'Increase quantity by 1', onclick: () => stepQty(1) }, '+'),
        )),
      el('div', { class: 'form-field' }, el('label', {}, 'Per-item value (CAD) *'), valInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Total value (auto)'), totalDisplay),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Amazon ASIN'), asinInput),
    ),
    errorEl,
    el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => addItem(view.boxId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) }, 'Create item'),
      el('button', { class: 'btn btn-secondary', onclick: goBack }, 'Cancel'),
    ),
  ));

  root.append(header, main);
}

async function addItem(boxId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) {
  const name = nameInput.value.trim();
  const category = categoryInput.value.trim();
  const quantity = Number(qtyInput.value);
  const perItemValue = Number(valInput.value);

  if (name === '') return setFieldError(errorEl, 'Name is required.');
  if (!Number.isInteger(quantity) || quantity < 1) return setFieldError(errorEl, 'Quantity must be a whole number of at least 1.');
  if (isNaN(perItemValue) || perItemValue < 0) return setFieldError(errorEl, 'Per-item value must be $0 or more.');

  try {
    const item = await api(`/api/boxes/${boxId}/items`, 'POST', {
      name, category, quantity, perItemValue, description: descInput.value.trim(), asin: asinInput.value.trim(),
    });
    const box = getBox(boxId);
    box.items.push(item);
    showToast('Item created');
    // Return to the box screen; drop the now-stale box entry from history so Back goes home.
    historyStack.pop();
    view = { name: 'box', boxId };
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}

// ---------- Category field (live search over existing categories) ----------

// Returns the input element. The dropdown of matching category names is
// rendered below it; picking a suggestion fills the input. Free text that
// matches nothing is kept as-is and becomes a new category on save.
function renderCategoryField(parentEl, initialValue) {
  const input = el('input', { type: 'text', placeholder: 'Category (optional)', value: initialValue });
  const dropdown = el('div', { class: 'category-dropdown' });
  const field = el('div', { class: 'category-field' }, input, dropdown);
  parentEl.append(field);

  function renderSuggestions(query) {
    dropdown.innerHTML = '';
    if (query === '') {
      dropdown.classList.remove('visible');
      return;
    }
    const all = getCategories();
    // query === null means "show everything" (field focused, empty value).
    const matches = query === null ? all : all.filter((name) => name.toLowerCase().includes(query));
    if (matches.length === 0) {
      dropdown.append(el('div', { class: 'category-dropdown-empty' }, 'No matching categories'));
    } else {
      for (const name of matches) {
        const row = el('div', {
          class: 'category-suggestion',
          onclick: () => { input.value = name; dropdown.classList.remove('visible'); },
        }, name);
        dropdown.append(row);
      }
    }
    dropdown.classList.add('visible');
  }

  input.addEventListener('input', () => renderSuggestions(input.value.trim()));
  // Only show the dropdown on focus when there are existing categories to suggest.
  input.addEventListener('focus', () => {
    if (getCategories().length > 0) renderSuggestions(input.value.trim() || null);
  });

  return input;
}

// ---------- Shared controls ----------

function wireQuantityStepper(qtyInput, valInput, totalDisplay) {
  function updateTotal() {
    const q = Number(qtyInput.value);
    const v = Number(valInput.value);
    totalDisplay.textContent = (Number.isFinite(q) && Number.isFinite(v)) ? fmtCad(Math.round(q * v * 100) / 100) : fmtCad(0);
  }
  function stepQty(delta) {
    let q = Number(qtyInput.value);
    if (!Number.isInteger(q)) q = 1;
    qtyInput.value = String(Math.max(1, q + delta));
    updateTotal();
  }
  qtyInput.addEventListener('input', updateTotal);
  valInput.addEventListener('input', updateTotal);
  return { stepQty };
}

function setFieldError(errorEl, msg) {
  errorEl.textContent = msg;
}

async function deleteItem(boxId, itemId) {
  const item = getItem(boxId, itemId);
  if (!item || !confirm(`Delete “${item.name}”?`)) return;
  try {
    await api(`/api/boxes/${boxId}/items/${itemId}`, 'DELETE');
    const box = getBox(boxId);
    box.items = box.items.filter((i) => i.id !== itemId);
    showToast('Item deleted');
    render();
  } catch (err) {
    showToast(err.message, true);
  }
}

async function deleteBox(boxId) {
  const box = getBox(boxId);
  if (!box || !confirm(`Delete box ${box.number} and all its items?`)) return;
  try {
    await api(`/api/boxes/${boxId}`, 'DELETE');
    data.boxes = data.boxes.filter((b) => b.id !== boxId);
    showToast('Box deleted');
    goToHome();
  } catch (err) {
    showToast(err.message, true);
  }
}

// ---------- Moves (save / load) ----------

// A "move" is a self-contained snapshot of every box and item in the app.
// It's exported as a JSON file so data can be carried between machines,
// browser instances, or future versions of the app (e.g. Electron).

const MOVE_FORMAT = 'movingbox-move';
const MOVE_VERSION = 1;

function buildMove() {
  return {
    format: MOVE_FORMAT,
    version: MOVE_VERSION,
    exportedAt: new Date().toISOString(),
    boxes: data.boxes.map((box) => ({
      number: box.number,
      description: box.description || '',
      items: (box.items || []).map((item) => ({
        name: item.name,
        quantity: item.quantity,
        perItemValue: item.perItemValue,
        description: item.description || '',
        asin: item.asin || '',
        category: item.category || '',
      })),
    })),
  };
}

function moveFileName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `movingbox-move-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.json`;
}

function exportMove() {
  if (!data || data.boxes.length === 0) {
    showToast('Nothing to save yet — add some boxes first.', true);
    return;
  }
  const blob = new Blob([JSON.stringify(buildMove(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = moveFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Move saved (${data.boxes.length} boxes)`);
}

function validateMoveFile(parsed) {
  const errors = [];
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return ['The file must contain a JSON object.'];
  }
  if (!Array.isArray(parsed.boxes)) {
    return ['No "boxes" array found in this file.'];
  }
  for (let i = 0; i < parsed.boxes.length; i++) {
    const box = parsed.boxes[i];
    if (!box || typeof box !== 'object' || Array.isArray(box)) {
      errors.push(`Box ${i + 1} is not an object.`);
      continue;
    }
    const number = Number(box.number);
    if (!Number.isInteger(number) || number < 1) {
      errors.push(`Box ${i + 1}: "number" must be a whole number of at least 1.`);
    }
    if (typeof box.description !== 'string') {
      errors.push(`Box ${i + 1}: "description" must be a string.`);
    }
    const items = Array.isArray(box.items) ? box.items : [];
    for (let j = 0; j < items.length; j++) {
      const item = items[j];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`Box ${i + 1}, item ${j + 1} is not an object.`);
        continue;
      }
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (name === '') errors.push(`Box ${i + 1}, item ${j + 1}: "name" is required.`);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        errors.push(`Box ${i + 1}, item ${j + 1}: "quantity" must be a whole number of at least 1.`);
      }
      const perItemValue = Number(item.perItemValue);
      if (isNaN(perItemValue) || perItemValue < 0) {
        errors.push(`Box ${i + 1}, item ${j + 1}: "perItemValue" must be $0 or more.`);
      }
      if (typeof item.category !== 'string') {
        errors.push(`Box ${i + 1}, item ${j + 1}: "category" must be a string.`);
      }
    }
  }
  return errors;
}

// Numbering modes for merging a move into existing boxes:
//   'keep'          — keep same numbers, duplicates allowed (current behaviour)
//   'importedFirst' — imported boxes keep their numbers; existing boxes are
//                     renumbered to start after the highest imported number
//   'existingFirst' — existing boxes keep their numbers; imported boxes are
//                     renumbered to start after the highest existing number
async function executeImport(move, mode, numberMode) {
  if (mode === 'replace') {
    for (const box of data.boxes) {
      await api(`/api/boxes/${box.id}`, 'DELETE');
    }
  } else if (numberMode === 'importedFirst') {
    // Imported boxes keep their numbers; shift existing boxes after them.
    const maxImported = move.boxes.length ? Math.max(...move.boxes.map((b) => Number(b.number))) : 0;
    if (maxImported > 0) {
      for (const box of data.boxes) {
        await api(`/api/boxes/${box.id}`, 'PUT', { number: box.number + maxImported, description: box.description });
      }
    }
  } else if (numberMode === 'existingFirst') {
    // Existing boxes keep their numbers; shift imported boxes after them.
    const maxExisting = data.boxes.length ? Math.max(...data.boxes.map((b) => Number(b.number))) : 0;
    for (const box of move.boxes) {
      box.number += maxExisting;
    }
  }
  const imported = [];
  for (const box of move.boxes) {
    const created = await api('/api/boxes', 'POST', { number: box.number, description: box.description });
    for (const item of box.items || []) {
      await api(`/api/boxes/${created.id}/items`, 'POST', {
        name: item.name,
        quantity: item.quantity,
        perItemValue: item.perItemValue,
        description: item.description,
        asin: item.asin,
        category: item.category || '',
      });
    }
    imported.push(created);
  }
  // Re-fetch so the local state matches what the server actually has.
  data = await api('/api/data', 'GET');
  showToast(`Move loaded (${imported.length} boxes)`);
  render();
}

async function loadMove() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      showToast('Could not read this file — it is not valid JSON.', true);
      return;
    }
    const errors = validateMoveFile(parsed);
    if (errors.length) {
      showToast(errors[0] + (errors.length > 1 ? ` (${errors.length} problems total)` : ''), true);
      return;
    }
    const boxCount = parsed.boxes.length;
    const itemCount = parsed.boxes.reduce((n, b) => n + (Array.isArray(b.items) ? b.items.length : 0), 0);

    // Numbering options for merge mode (ignored when replacing).
    let selectedNumberMode = 'keep';
    const numberingOptions = [
      { value: 'keep', label: 'Keep same numbers', sub: 'duplicates allowed' },
      { value: 'importedFirst', label: 'Imported boxes first', sub: 'existing boxes get renumbered after them' },
      { value: 'existingFirst', label: 'Existing boxes first', sub: 'imported boxes get renumbered after them' },
    ];
    const optionRefs = [];
    const radioGroup = el('div', { class: 'modal-radios' },
      numberingOptions.map((opt) => {
        const inputEl = el('input', { type: 'checkbox', value: opt.value });
        const label = el('label', { class: 'radio-option' },
          inputEl,
          el('span', {}, opt.label),
          el('span', { class: 'radio-option-sub' }, opt.sub),
        );
        inputEl.addEventListener('change', () => {
          selectedNumberMode = opt.value;
          for (const ref of optionRefs) ref.classList.toggle('selected', ref === label);
        });
        optionRefs.push(label);
        return label;
      })
    );
    // Default selection: keep same numbers (current behaviour).
    radioGroup.children[0].children[0].checked = true;
    optionRefs[0].classList.add('selected');

    const mode = await showModal(
      'Load move',
      el('div', {},
        el('p', {}, `This move contains ${boxCount} box${boxCount === 1 ? '' : 'es'} and ${itemCount} item${itemCount === 1 ? '' : 's'}.`),
        el('p', { class: 'modal-section-label' }, 'Box numbers on merge'),
        radioGroup,
      ),
      [
        { label: 'Merge with current boxes', value: 'merge', cls: 'btn btn-secondary' },
        { label: 'Replace all current boxes', value: 'replace', cls: 'btn btn-danger' },
        { label: 'Cancel', value: null, cls: 'btn btn-secondary' },
      ],
    );
    if (mode === null) return; // cancelled
    try {
      await executeImport(parsed, mode, selectedNumberMode);
    } catch (err) {
      showToast(err.message || 'Failed to load move.', true);
    }
  };
  input.click();
}

function renderMoveControls() {
  return [
    el('button', { class: 'icon-btn move-save-btn', title: 'Save move (export all boxes and items to a file)', onclick: exportMove }, '💾'),
    el('button', { class: 'icon-btn move-load-btn', title: 'Load move (import boxes and items from a file)', onclick: loadMove }, '📥'),
  ];
}

// ---------- Modal ----------

function showModal(title, body, buttons) {
  return new Promise((resolve) => {
    const overlay = el('div', { class: 'modal-overlay' },
      el('div', { class: 'modal', onclick: (e) => e.stopPropagation() },
        el('h2', { class: 'card-title' }, title),
        body,
        el('div', { class: 'modal-actions' },
          buttons.map((b) => el('button', {
            class: b.cls || 'btn btn-secondary',
            onclick: () => { close(); resolve(b.value); },
          }, b.label)),
        ),
      ),
    );
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    }
    function onKey(e) {
      if (e.key === 'Escape') { close(); resolve(null); }
    }
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { close(); resolve(null); }
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
  });
}

// ---------- Router / render ----------

function render() {
  const app = document.getElementById('app');
  app.innerHTML = '';
  if (view.name === 'home') renderHome(app);
  else if (view.name === 'box') renderBox(app);
  else if (view.name === 'item') renderItem(app);
  else if (view.name === 'category') renderCategory(app);
  else if (view.name === 'newBox') renderNewBox(app);
  else if (view.name === 'newItem') renderNewItem(app);
}

async function init() {
  try {
    data = await api('/api/data', 'GET');
  } catch (err) {
    document.getElementById('app').innerHTML =
      '<main class="main"><div class="empty-state">Could not load data.<br>Is the server running? (' + err.message + ')</div></main>';
    return;
  }
  // Collapse the search bar when clicking anywhere outside of it.
  document.addEventListener('click', (e) => {
    const bar = document.querySelector('.search-bar');
    if (!bar || !bar.classList.contains('expanded')) return;
    if (!bar.contains(e.target)) collapseSearch(bar);
  });

  // Close the category input's suggestion dropdown when clicking outside it.
  document.addEventListener('click', (e) => {
    const dropdown = document.querySelector('.category-dropdown.visible');
    if (!dropdown) return;
    const field = dropdown.closest('.category-field');
    if (field && field.contains(e.target)) return;
    dropdown.classList.remove('visible');
  });

  applyTheme(data.settings.theme);
  render();
}

init();
