import { state } from './state.js';

// ---------- Data helpers ----------

export function getBox(id) { return state.data.boxes.find((b) => b.id === id); }
export function getItem(boxId, itemId) {
  const box = getBox(boxId);
  return box ? box.items.find((i) => i.id === itemId) : null;
}

// Categories are derived from the items that use them (no separate entity),
// so a category only exists while at least one item references it.
export function getCategories() {
  const names = new Set();
  for (const box of state.data.boxes) {
    for (const item of box.items) {
      if (item.category) names.add(item.category);
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

export function categoryItemCount(name) {
  let count = 0;
  for (const box of state.data.boxes) {
    for (const item of box.items) {
      if (item.category === name) count++;
    }
  }
  return count;
}

export function itemTotal(item) {
  return Math.round(item.quantity * item.perItemValue * 100) / 100;
}

export function boxTotal(box) {
  return Math.round(box.items.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100;
}

const CAD_FORMAT = new Intl.NumberFormat('ca-CA', { style: 'currency', currency: 'CAD' });
export function fmtCad(value) { return CAD_FORMAT.format(Number(value) || 0); }
