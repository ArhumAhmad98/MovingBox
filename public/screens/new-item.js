import { state } from '../state.js';
import { el, setFieldError } from '../dom.js';
import { goBack } from '../navigation.js';
import { getBox, fmtCad } from '../data.js';
import { renderHeader } from '../header.js';
import { renderCategoryField } from '../category-field.js';
import { wireQuantityStepper } from '../quantity-stepper.js';
import { deleteItem } from '../actions.js';
import { api } from '../api.js';
import { showToast } from '../toast.js';
import { render } from '../router.js';

// ---------- New item screen ----------

export function renderNewItem(root) {
  const header = renderHeader({ title: 'New Item' });
  const main = el('main', { class: 'main' });

  const nameInput = el('input', { type: 'text', placeholder: 'Item name (required)' });
  const categoryField = el('div', { class: 'form-field' }, el('label', {}, 'Category'));
  const categoryInput = renderCategoryField(categoryField, '');
  const qtyInput = el('input', { type: 'number', min: '1', step: '1', value: '1' });
  const valInput = el('input', { type: 'number', min: '0', step: '0.01', value: '0' });
  const descInput = el('input', { type: 'text', placeholder: 'Description (optional)' });
  const asinInput = el('input', { type: 'text', placeholder: 'Amazon ASIN (optional)' });
  const totalDisplay = el('div', { class: 'total-value-display' }, fmtCad(0));
  const errorEl = el('div', { class: 'error-text' });

  const { stepQty } = wireQuantityStepper(qtyInput, valInput, totalDisplay);

  main.append(el('section', { class: 'item-card' },
    el('h2', { class: 'card-title' }, 'Create a new item'),
    el('div', { class: 'item-detail-grid' },
      el('div', { class: 'form-field' }, el('label', {}, 'Name *'), nameInput),
      categoryField,
      el('div', { class: 'form-field' }, el('label', {}, 'Quantity *'),
        el('div', { class: 'quantity-stepper' },
          el('button', { class: 'step-btn', title: 'Decrease quantity by 1', onclick: () => stepQty(-1) }, '−'),
          qtyInput,
          el('button', { class: 'step-btn', title: 'Increase quantity by 1', onclick: () => stepQty(1) }, '+'),
        )),
      el('div', { class: 'form-field' }, el('label', {}, 'Per-item value (CAD) *'), valInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Total value (auto)'), totalDisplay),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
      el('div', { class: 'form-field' }, el('label', {}, 'Amazon ASIN'), asinInput),
    ),
    errorEl,
    el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => addItem(state.view.boxId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) }, 'Create item'),
      el('button', { class: 'btn btn-secondary', onclick: goBack }, 'Cancel'),
    ),
  ));

  root.append(header, main);
}

async function addItem(boxId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) {
  const name = nameInput.value.trim();
  const category = categoryInput.value.trim();
  const quantity = Number(qtyInput.value);
  const perItemValue = Number(valInput.value);

  if (name === '') return setFieldError(errorEl, 'Name is required.');
  if (!Number.isInteger(quantity) || quantity < 1) return setFieldError(errorEl, 'Quantity must be a whole number of at least 1.');
  if (isNaN(perItemValue) || perItemValue < 0) return setFieldError(errorEl, 'Per-item value must be $0 or more.');

  try {
    const item = await api(`/api/boxes/${boxId}/items`, 'POST', {
      name, category, quantity, perItemValue, description: descInput.value.trim(), asin: asinInput.value.trim(),
    });
    const box = getBox(boxId);
    box.items.push(item);
    showToast('Item created');
    // Return to the box screen; drop the now-stale box entry from history so Back goes home.
    state.historyStack.pop();
    state.view = { name: 'box', boxId };
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}
