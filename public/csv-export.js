import { state } from './state.js';
import { el } from './dom.js';
import { showToast } from './toast.js';
import { itemTotal, boxTotal } from './data.js';

// ---------- CSV export (shipping summary) ----------
//
// Exports every box and item to a CSV file for the shipping company, which asks
// for a summary of the contents and value of each box:
//   - one row per item, grouped by box in box-number order
//   - the box description identifies each box (no box number column); boxes are
//     separated by a blank line so you can see which box an item is in
//   - a "TOTAL" row after each box's items shows the total number of individual
//     items (an item with quantity 3 counts as 3) and the box's total value

const CSV_HEADER = [
  'Box Description',
  'Item Name',
  'Quantity',
  'Per Item Value',
  'Total Value',
  'Item Description',
  'Category',
  'ASIN',
];

// Quote a field if it contains a comma, quote, or newline (RFC 4180).
function csvEscape(value) {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

// The box description identifies the box in the CSV; fall back to "Box N" when
// a box has no description so its items are never ambiguous.
function boxLabel(box) {
  return box.description || `Box ${box.number}`;
}

export function buildCsv() {
  const lines = [CSV_HEADER.join(',')];
  const boxes = [...state.data.boxes].sort((a, b) => a.number - b.number);
  for (const box of boxes) {
    const label = csvEscape(boxLabel(box));
    for (const item of box.items || []) {
      lines.push([
        label,
        csvEscape(item.name),
        String(item.quantity),
        formatMoney(item.perItemValue),
        formatMoney(itemTotal(item)),
        csvEscape(item.description || ''),
        csvEscape(item.category || ''),
        csvEscape(item.asin || ''),
      ].join(','));
    }
    // Box totals: total number of individual items (quantity 3 counts as 3)
    // and the box's total value.
    const itemCount = (box.items || []).reduce((sum, i) => sum + Number(i.quantity), 0);
    lines.push([label, 'TOTAL', String(itemCount), '', formatMoney(boxTotal(box)), '', '', ''].join(','));
    if (box !== boxes[boxes.length - 1]) lines.push(''); // blank line between boxes
  }
  // BOM so Excel opens the file as UTF-8.
  return '\uFEFF' + lines.join('\n') + '\n';
}

function csvFileName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `movingbox-csv-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.csv`;
}

export function exportCsv() {
  if (!state.data || state.data.boxes.length === 0) {
    showToast('Nothing to export yet — add some boxes first.', true);
    return;
  }
  const blob = new Blob([buildCsv()], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = csvFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`CSV exported (${state.data.boxes.length} boxes)`);
}

export function renderCsvExportControl() {
  return el('button', { class: 'icon-btn csv-export-btn', title: 'Export CSV (per-box item summary for the shipping company)', onclick: exportCsv }, '📄');
}
