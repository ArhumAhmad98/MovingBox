import { state } from './state.js';
import { api } from './api.js';
import { showToast } from './toast.js';
import { getBox, getItem, fmtCad, getTrackingNumbers } from './data.js';
import { goToHome } from './navigation.js';
import { render } from './router.js';
import { el } from './dom.js';
import { showModal } from './modal.js';

// ---------- Actions (mutations shared across screens) ----------

export async function deleteItem(boxId, itemId) {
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

export async function deleteBox(boxId) {
  const box = getBox(boxId);
  if (!box || !confirm(`Delete box ${box.number} and all its items?`)) return;
  try {
    await api(`/api/boxes/${boxId}`, 'DELETE');
    state.data.boxes = state.data.boxes.filter((b) => b.id !== boxId);
    showToast('Box deleted');
    goToHome();
  } catch (err) {
    showToast(err.message, true);
  }
}

// Add a tracking number to a box. The same number may be tracked by several
// boxes; duplicates within one box are rejected by the server.
export async function addTrackingNumber(boxId, number) {
  const box = getBox(boxId);
  if (!box) return;
  const trimmed = String(number).trim();
  if (trimmed === '') return;
  try {
    await api(`/api/boxes/${boxId}/tracking-numbers`, 'POST', { number: trimmed });
    const updated = getBox(boxId);
    updated.trackingNumbers.push(trimmed);
    showToast('Tracking number added');
    render();
  } catch (err) {
    showToast(err.message, true);
  }
}

export async function removeTrackingNumber(boxId, number) {
  const box = getBox(boxId);
  if (!box || !getTrackingNumbers(box).includes(number)) return;
  if (!confirm(`Remove tracking number "${number}" from box ${box.number}?`)) return;
  try {
    await api(`/api/boxes/${boxId}/tracking-numbers`, 'DELETE', { number });
    const updated = getBox(boxId);
    updated.trackingNumbers = updated.trackingNumbers.filter((n) => n !== number);
    showToast('Tracking number removed');
    render();
  } catch (err) {
    showToast(err.message, true);
  }
}

// Two items are considered the same when their names and per-item values match,
// or when they share a non-empty ASIN (mirrors the server's isSameItem).
function isSameItem(a, b) {
  const sameNameValue = a.name === b.name && a.perItemValue === b.perItemValue;
  const sameAsin = a.asin !== '' && a.asin === b.asin;
  return sameNameValue || sameAsin;
}

// Move an item (or part of it) from its current box into another box.
export async function moveItem(boxId, itemId) {
  const box = getBox(boxId);
  const item = getItem(boxId, itemId);
  if (!box || !item) return;

  const otherBoxes = state.data.boxes.filter((b) => b.id !== boxId);
  if (otherBoxes.length === 0) {
    showToast('No other boxes to move this item into.');
    return;
  }

  // Destination picker.
  const selectEl = el('select', { class: 'sort-select' });
  for (const b of otherBoxes) {
    const opt = el('option', {}, `Box ${b.number}${b.description ? ' — ' + b.description : ''}`);
    opt.value = b.id;
    selectEl.append(opt);
  }

  // Quantity picker (only when the item has more than one).
  let qtyInput = null;
  if (item.quantity > 1) {
    qtyInput = el('input', { type: 'number', min: '1', max: String(item.quantity), step: '1', value: String(item.quantity) });
  }

  // Combine prompt — shown when the destination already contains the same item.
  const combineSection = el('div', {});
  let combineValue = true; // default: combine into one item

  function moveQty() {
    return qtyInput ? (Number(qtyInput.value) || item.quantity) : item.quantity;
  }

  function refreshCombinePrompt() {
    combineSection.innerHTML = '';
    const target = state.data.boxes.find((b) => b.id === selectEl.value);
    if (!target) return;
    const match = target.items.find((i) => isSameItem(i, item));
    if (!match) return;
    combineSection.append(
      el('p', { class: 'modal-section-label' }, 'Already in destination'),
      el('p', {}, `This box already has “${match.name}” (qty ${match.quantity}, ${fmtCad(match.perItemValue)} each).`),
      el('div', { class: 'modal-radios' }, [
        { value: true, label: 'Combine into one item', sub: `quantity becomes ${match.quantity + moveQty()}` },
        { value: false, label: 'Keep as separate items', sub: 'a new entry is added to the destination box' },
      ].map((opt) => {
        const inputEl = el('input', { type: 'checkbox', checked: opt.value === combineValue });
        const label = el('label', { class: 'radio-option' },
          inputEl,
          el('span', {}, opt.label),
          el('span', { class: 'radio-option-sub' }, opt.sub),
        );
        inputEl.addEventListener('change', () => { combineValue = opt.value; });
        return label;
      })),
    );
  }

  selectEl.addEventListener('change', refreshCombinePrompt);
  if (qtyInput) qtyInput.addEventListener('input', refreshCombinePrompt);
  refreshCombinePrompt();

  const mode = await showModal(
    `Move “${item.name}”`,
    el('div', {},
      el('div', { class: 'form-field' }, el('label', {}, 'Destination box'), selectEl),
      qtyInput ? el('div', { class: 'form-field' }, el('label', {}, `How many to move? (of ${item.quantity})`), qtyInput) : null,
      combineSection,
    ),
    [
      { label: 'Move', value: true, cls: 'btn btn-primary' },
      { label: 'Cancel', value: null, cls: 'btn btn-secondary' },
    ],
  );
  if (mode !== true) return; // cancelled

  try {
    const res = await api(`/api/boxes/${boxId}/items/${itemId}/move`, 'POST', {
      toBoxId: selectEl.value, quantity: moveQty(), combine: combineValue,
    });
    state.data = await api('/api/data', 'GET'); // re-fetch so local state matches the server
    showToast(res.combined ? `Combined ${res.moved} × “${item.name}” with the existing item` : `Moved ${res.moved} × “${item.name}”`);
    render();
  } catch (err) {
    showToast(err.message, true);
  }
}
