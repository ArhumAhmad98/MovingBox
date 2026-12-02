import { el } from './dom.js';

// ---------- Toast ----------

let toastTimer = null;
export function showToast(msg, isError = false) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = el('div', { class: 'toast' + (isError ? ' error' : ''), onclick: () => t.remove() }, msg);
  document.body.appendChild(t);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.remove(), 2500);
}
