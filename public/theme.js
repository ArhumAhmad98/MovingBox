import { state } from './state.js';
import { el } from './dom.js';
import { api } from './api.js';
import { showToast } from './toast.js';

// ---------- Theme ----------

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('movingbox-theme', theme); } catch (e) { /* storage unavailable */ }
}

export function renderThemeToggle() {
  const dark = state.data.settings.theme === 'dark';
  return el('button', {
    class: 'icon-btn theme-toggle',
    title: dark ? 'Switch to light mode' : 'Switch to dark mode',
    // Read the current state at click time so the button never goes stale.
    onclick: () => setTheme(state.data.settings.theme === 'dark' ? 'light' : 'dark'),
  }, dark ? '☀️' : '🌙');
}

export async function setTheme(theme) {
  if (state.data.settings.theme === theme) return;
  state.data.settings.theme = theme;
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
