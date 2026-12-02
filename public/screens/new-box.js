import { state } from '../state.js';
import { el, setFieldError } from '../dom.js';
import { goBack } from '../navigation.js';
import { renderHeader } from '../header.js';
import { api } from '../api.js';
import { showToast } from '../toast.js';
import { render } from '../router.js';

// ---------- New box screen ----------

export function renderNewBox(root) {
  const numbers = state.data.boxes.map((b) => Number(b.number)).filter(Number.isInteger);
  const defaultNumber = numbers.length ? Math.max(...numbers) + 1 : 1;

  const header = renderHeader({ title: 'New Box' });
  const main = el('main', { class: 'main' });

  const numberInput = el('input', { type: 'number', min: '1', step: '1', value: String(defaultNumber) });
  const descInput = el('input', { type: 'text', placeholder: 'Describe this box (optional)' });
  const errorEl = el('div', { class: 'error-text' });

  main.append(el('section', { class: 'box-info-card' },
    el('h2', { class: 'card-title' }, 'Create a new box'),
    el('div', { class: 'form-row' },
      el('div', { class: 'form-field' }, el('label', {}, 'Number *'), numberInput, errorEl),
      el('div', { class: 'form-field' }, el('label', {}, 'Description'), descInput),
    ),
    el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
      el('button', { class: 'btn btn-primary', onclick: () => createBox(numberInput, descInput, errorEl) }, 'Create box'),
      el('button', { class: 'btn btn-secondary', onclick: goBack }, 'Cancel'),
    ),
  ));

  root.append(header, main);
}

async function createBox(numberInput, descInput, errorEl) {
  const number = Number(numberInput.value);
  if (!Number.isInteger(number) || number < 1) return setFieldError(errorEl, 'Box number must be a whole number of at least 1.');
  try {
    const box = await api('/api/boxes', 'POST', { number, description: descInput.value.trim() });
    state.data.boxes.push(box);
    showToast('Box created');
    // Go straight to the new box's screen. History stays [home], so Back returns home.
    state.view = { name: 'box', boxId: box.id };
    render();
  } catch (err) {
    setFieldError(errorEl, err.message);
  }
}
