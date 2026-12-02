'use strict';

/* ------------------------------------------------------------------ */
/* MovingBox — client app entry point (vanilla JS, no build step)      */
/*                                                                      */
/* The rest of the app is split into ES modules in this folder:         */
/*   - core:     state.js, dom.js, api.js, data.js, navigation.js,      */
/*               toast.js, modal.js, router.js                         */
/*   - components: header.js, search-bar.js, theme.js, view-toggle.js,  */
/*               moves.js, category-field.js, quantity-stepper.js,     */
/*               actions.js                                            */
/*   - screens:  screens/home.js, screens/box.js, screens/item.js,      */
/*               screens/category.js, screens/new-box.js,              */
/*               screens/new-item.js                                   */
/* ------------------------------------------------------------------ */

import { state } from './state.js';
import { api } from './api.js';
import { applyTheme } from './theme.js';
import { collapseSearch } from './search-bar.js';
import { render } from './router.js';

// ---------- Bootstrap ----------

async function init() {
  try {
    state.data = await api('/api/data', 'GET');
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

  applyTheme(state.data.settings.theme);
  render();
}

init();
