import { state } from './state.js';
import { render } from './router.js';

// ---------- Navigation ----------

export function sameView(a, b) {
  if (a.name !== b.name) return false;
  if (a.name === 'home') return true;
  if (a.name === 'category') return a.categoryId === b.categoryId;
  if (a.name === 'tracking') return a.trackingNumber === b.trackingNumber;
  if (a.name === 'search') return a.query === b.query;
  return a.boxId === b.boxId && a.itemId === b.itemId;
}

export function navigate(next) {
  if (sameView(state.view, next)) return;
  state.historyStack.push(state.view);
  state.view = next;
  render();
}

export function goBack() {
  const prev = state.historyStack.pop();
  if (!prev) return;
  state.view = prev;
  render();
}

export function goToHome() {
  state.historyStack.length = 0;
  state.view = { name: 'home' };
  render();
}
