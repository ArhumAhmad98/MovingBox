import { state } from '../state.js';
import { el, setFieldError } from '../dom.js';
import { navigate, goToHome } from '../navigation.js';
import { getBox, getItem, itemTotal, fmtCad } from '../data.js';
import { renderHeader } from '../header.js';
import { renderCategoryField } from '../category-field.js';
import { wireQuantityStepper } from '../quantity-stepper.js';
import { deleteItem, moveItem } from '../actions.js';
import { api } from '../api.js';
import { showToast } from '../toast.js';
import { render } from '../router.js';

// ---------- Item detail screen ----------

export function renderItem(root) {
  const box = getBox(state.view.boxId);
  const item = box ? getItem(box.id, state.view.itemId) : null;
  if (!item) return goToHome();

  const header = renderHeader({ title: `Edit “${item.name}”` });

  const main = el('main', { class: 'main' });

  // Context chips: click the box to jump to that box's screen, or the
  // category to jump to its screen (only shown when the item has one).
  const contextRow = el('div', { class: 'item-context' },
    el('button', {
      class: 'context-chip',
      title: `View Box ${box.number}`,
      onclick: () => navigate({ name: 'box', boxId: box.id }),
    }, '📦', el('span', { class: 'context-chip-label' }, `Box ${box.number}${box.description ? ' — ' + box.description : ''}`)),
    item.category
      ? el('button', {
          class: 'context-chip',
          title: `View “${item.category}” category`,
          onclick: () => navigate({ name: 'category', categoryId: item.category }),
        }, '🏷️', el('span', { class: 'context-chip-label' }, item.category))
      : null,
  );

  const nameInput = el('input', { type: 'text', value: item.name });
  const categoryField = el('div', { class: 'form-field' }, el('label', {}, 'Category'));
  const categoryInput = renderCategoryField(categoryField, item.category);
  const qtyInput = el('input', { type: 'number', min: '1', step: '1', value: String(item.quantity) });
  const valInput = el('input', { type: 'number', min: '0', step: '0.01', value: String(item.perItemValue) });
  const descInput = el('input', { type: 'text', placeholder: 'Description (optional)', value: item.description });
  const asinInput = el('input', { type: 'text', placeholder: 'Amazon ASIN (optional)', value: item.asin });
  const totalDisplay = el('div', { class: 'total-value-display' }, fmtCad(itemTotal(item)));
  const errorEl = el('div', { class: 'error-text' });

  const { stepQty } = wireQuantityStepper(qtyInput, valInput, totalDisplay);

  main.append(el('section', { class: 'item-card' },
    el('h2', { class: 'card-title' }, 'Edit Item'),
    contextRow,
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
      el('button', { class: 'btn btn-primary', onclick: () => saveItem(box.id, item.id, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) }, 'Save item'),
      el('button', { class: 'btn btn-secondary', title: 'Move this item (or part of it) into another box', onclick: () => moveItem(box.id, item.id) }, 'Move to other box'),
      el('button', { class: 'btn btn-danger', onclick: () => deleteItem(box.id, item.id) }, 'Delete item'),
    ),
  ));

  root.append(header, main);
}

async function saveItem(boxId, itemId, nameInput, categoryInput, qtyInput, valInput, descInput, asinInput, errorEl) {
  const name = nameInput.value.trim();
  const category = categoryInput.value.trim();
  const quantity = Number(qtyInput.value);
  const perItemValue = Number(valInput.value);

  if (name === '') return setFieldError(errorEl, 'Name is required.');
  if (!Number.isInteger(quantity) || quantity < 1) return setFieldError(errorEl, 'Quantity must be a whole number of at least 1.');
  if (isNaN(perItemValue) || perItemValue < 0) return setFieldError(errorEl, 'Per-item value must be $0 or more.');

  try {
    await api(`/api/boxes/${boxId}/items/${itemId}`, 'PUT', {
      name, category, quantity, perItemValue, description: descInput.value.trim(), asin: asinInput.value.trim(),
    });
    const item = getItem(boxId, itemId);
    item.name = name;
    item.category = category;
    item.quantity = quantity;
    item.perItemValue = perItemValue;
    item.description = descInput.value.trim();
    item.asin = asinInput.value.trim();
    showToast('Item saved');
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}
