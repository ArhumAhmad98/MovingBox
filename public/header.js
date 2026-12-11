import { state } from './state.js';
import { el } from './dom.js';
import { goToHome, goBack } from './navigation.js';
import { renderSearchBar } from './search-bar.js';
import { renderMoveControls } from './moves.js';
import { renderCsvExportControl } from './csv-export.js';
import { renderThemeToggle } from './theme.js';

// ---------- Header ----------

export function renderHeader({ title, right }) {
  const rightNodes = Array.isArray(right) ? right : [right];
  return el('header', { class: 'site-header' },
    el('div', { class: 'header-left' },
      el('button', { class: 'home-btn', title: 'Go to home screen', onclick: goToHome },
        el('span', { class: 'home-btn-emoji' }, '🏠'),
        el('span', { class: 'home-btn-label' }, 'Home'),
      ),
      state.historyStack.length > 0
        ? el('button', { class: 'icon-btn', title: 'Back', onclick: goBack }, '←')
        : null,
      // Title moved next to the back arrow so the search bar can own the centre.
      title ? el('span', { class: 'header-title' }, title) : null,
    ),
    el('div', { class: 'header-center' }, renderSearchBar()),
    el('div', { class: 'header-right' }, ...rightNodes, renderMoveControls(), renderCsvExportControl(), renderThemeToggle()),
  );
}
