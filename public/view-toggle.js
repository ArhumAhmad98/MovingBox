import { state } from './state.js';
import { el } from './dom.js';
import { api } from './api.js';
import { showToast } from './toast.js';
import { render } from './router.js';

// Shared Tiles/List toggle used by the home, category, and box screens.
export async function setViewMode(mode) {
  if (state.data.settings.viewMode === mode) return;
  state.data.settings.viewMode = mode;
  try {
    await api('/api/settings', 'PUT', { viewMode: mode });
  } catch (err) {
    showToast(err.message, true);
  }
  render();
}

export function renderViewToggle() {
  const mode = state.data.settings.viewMode;
  return el('div', { class: 'view-toggle' },
    el('button', { class: mode === 'tiles' ? 'active' : '', onclick: () => setViewMode('tiles') }, 'Tiles'),
    el('button', { class: mode === 'list' ? 'active' : '', onclick: () => setViewMode('list') }, 'List'));
}
