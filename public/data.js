import { state } from './state.js';

// ---------- Data helpers ----------

export function getBox(id) { return state.data.boxes.find((b) => b.id === id); }

// All boxes that track a given tracking number (exact match after trim).
// This is the lookup the "tracking number page" will use to list every box
// associated with one number.
export function getBoxesByTrackingNumber(number) {
  const q = String(number ?? '').trim();
  if (!q) return [];
  return state.data.boxes.filter((b) => (b.trackingNumbers || []).includes(q));
}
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

// Search matching, shared by the search bar dropdown and the full search
// results screen.

// Boxes match on their description only (the number is not searchable).
export function searchBoxes(query) {
  return state.data.boxes.filter((box) => box.description.toLowerCase().includes(query));
}

// Every (box, item) entry is its own result, so the same item stored in
// multiple boxes shows up once per box.
export function searchItems(query) {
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

// For the "add tracking number" screen: match boxes by their number,
// description, or anything inside them (item names, descriptions, ASINs).
export function searchBoxesByNumberOrContents(query) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return state.data.boxes;
  return state.data.boxes.filter((box) => {
    if (String(box.number).includes(q)) return true;
    if ((box.description || '').toLowerCase().includes(q)) return true;
    return box.items.some(
      (item) => item.name.toLowerCase().includes(q)
        || (item.description || '').toLowerCase().includes(q)
        || item.asin.toLowerCase().includes(q),
    );
  });
}

export function itemTotal(item) {
  return Math.round(item.quantity * item.perItemValue * 100) / 100;
}

export function boxTotal(box) {
  return Math.round(box.items.reduce((sum, i) => sum + itemTotal(i), 0) * 100) / 100;
}

// Tracking numbers on a box (always an array; the server normalizes it).
export function getTrackingNumbers(box) { return box.trackingNumbers || []; }

const CAD_FORMAT = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
export function fmtCad(value) { return CAD_FORMAT.format(Number(value) || 0); }
