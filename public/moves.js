import { state } from './state.js';
import { el } from './dom.js';
import { api } from './api.js';
import { showToast } from './toast.js';
import { showModal } from './modal.js';
import { render } from './router.js';

// ---------- Moves (save / load) ----------

// A "move" is a self-contained snapshot of every box and item in the app.
// It's exported as a JSON file so data can be carried between machines,
// browser instances, or future versions of the app (e.g. Electron).

const MOVE_FORMAT = 'movingbox-move';
const MOVE_VERSION = 1;

function buildMove() {
  return {
    format: MOVE_FORMAT,
    version: MOVE_VERSION,
    exportedAt: new Date().toISOString(),
    boxes: state.data.boxes.map((box) => ({
      number: box.number,
      description: box.description || '',
      items: (box.items || []).map((item) => ({
        name: item.name,
        quantity: item.quantity,
        perItemValue: item.perItemValue,
        description: item.description || '',
        asin: item.asin || '',
        category: item.category || '',
      })),
    })),
  };
}

function moveFileName() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `movingbox-move-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}.json`;
}

export function exportMove() {
  if (!state.data || state.data.boxes.length === 0) {
    showToast('Nothing to save yet — add some boxes first.', true);
    return;
  }
  const blob = new Blob([JSON.stringify(buildMove(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = moveFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`Move saved (${state.data.boxes.length} boxes)`);
}

function validateMoveFile(parsed) {
  const errors = [];
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return ['The file must contain a JSON object.'];
  }
  if (!Array.isArray(parsed.boxes)) {
    return ['No "boxes" array found in this file.'];
  }
  for (let i = 0; i < parsed.boxes.length; i++) {
    const box = parsed.boxes[i];
    if (!box || typeof box !== 'object' || Array.isArray(box)) {
      errors.push(`Box ${i + 1} is not an object.`);
      continue;
    }
    const number = Number(box.number);
    if (!Number.isInteger(number) || number < 1) {
      errors.push(`Box ${i + 1}: "number" must be a whole number of at least 1.`);
    }
    if (typeof box.description !== 'string') {
      errors.push(`Box ${i + 1}: "description" must be a string.`);
    }
    const items = Array.isArray(box.items) ? box.items : [];
    for (let j = 0; j < items.length; j++) {
      const item = items[j];
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`Box ${i + 1}, item ${j + 1} is not an object.`);
        continue;
      }
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (name === '') errors.push(`Box ${i + 1}, item ${j + 1}: "name" is required.`);
      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity < 1) {
        errors.push(`Box ${i + 1}, item ${j + 1}: "quantity" must be a whole number of at least 1.`);
      }
      const perItemValue = Number(item.perItemValue);
      if (isNaN(perItemValue) || perItemValue < 0) {
        errors.push(`Box ${i + 1}, item ${j + 1}: "perItemValue" must be $0 or more.`);
      }
      if (typeof item.category !== 'string') {
        errors.push(`Box ${i + 1}, item ${j + 1}: "category" must be a string.`);
      }
    }
  }
  return errors;
}

// Numbering modes for merging a move into existing boxes:
//   'keep'          — keep same numbers, duplicates allowed (current behaviour)
//   'importedFirst' — imported boxes keep their numbers; existing boxes are
//                     renumbered to start after the highest imported number
//   'existingFirst' — existing boxes keep their numbers; imported boxes are
//                     renumbered to start after the highest existing number
async function executeImport(move, mode, numberMode) {
  if (mode === 'replace') {
    for (const box of state.data.boxes) {
      await api(`/api/boxes/${box.id}`, 'DELETE');
    }
  } else if (numberMode === 'importedFirst') {
    // Imported boxes keep their numbers; shift existing boxes after them.
    const maxImported = move.boxes.length ? Math.max(...move.boxes.map((b) => Number(b.number))) : 0;
    if (maxImported > 0) {
      for (const box of state.data.boxes) {
        await api(`/api/boxes/${box.id}`, 'PUT', { number: box.number + maxImported, description: box.description });
      }
    }
  } else if (numberMode === 'existingFirst') {
    // Existing boxes keep their numbers; shift imported boxes after them.
    const maxExisting = state.data.boxes.length ? Math.max(...state.data.boxes.map((b) => Number(b.number))) : 0;
    for (const box of move.boxes) {
      box.number += maxExisting;
    }
  }
  const imported = [];
  for (const box of move.boxes) {
    const created = await api('/api/boxes', 'POST', { number: box.number, description: box.description });
    for (const item of box.items || []) {
      await api(`/api/boxes/${created.id}/items`, 'POST', {
        name: item.name,
        quantity: item.quantity,
        perItemValue: item.perItemValue,
        description: item.description,
        asin: item.asin,
        category: item.category || '',
      });
    }
    imported.push(created);
  }
  // Re-fetch so the local state matches what the server actually has.
  state.data = await api('/api/data', 'GET');
  showToast(`Move loaded (${imported.length} boxes)`);
  render();
}

async function loadMove() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      showToast('Could not read this file — it is not valid JSON.', true);
      return;
    }
    const errors = validateMoveFile(parsed);
    if (errors.length) {
      showToast(errors[0] + (errors.length > 1 ? ` (${errors.length} problems total)` : ''), true);
      return;
    }
    const boxCount = parsed.boxes.length;
    const itemCount = parsed.boxes.reduce((n, b) => n + (Array.isArray(b.items) ? b.items.length : 0), 0);

    // Numbering options for merge mode (ignored when replacing).
    let selectedNumberMode = 'keep';
    const numberingOptions = [
      { value: 'keep', label: 'Keep same numbers', sub: 'duplicates allowed' },
      { value: 'importedFirst', label: 'Imported boxes first', sub: 'existing boxes get renumbered after them' },
      { value: 'existingFirst', label: 'Existing boxes first', sub: 'imported boxes get renumbered after them' },
    ];
    const optionRefs = [];
    const radioGroup = el('div', { class: 'modal-radios' },
      numberingOptions.map((opt) => {
        const inputEl = el('input', { type: 'checkbox', value: opt.value });
        const label = el('label', { class: 'radio-option' },
          inputEl,
          el('span', {}, opt.label),
          el('span', { class: 'radio-option-sub' }, opt.sub),
        );
        inputEl.addEventListener('change', () => {
          selectedNumberMode = opt.value;
          for (const ref of optionRefs) ref.classList.toggle('selected', ref === label);
        });
        optionRefs.push(label);
        return label;
      })
    );
    // Default selection: keep same numbers (current behaviour).
    radioGroup.children[0].children[0].checked = true;
    optionRefs[0].classList.add('selected');

    const mode = await showModal(
      'Load move',
      el('div', {},
        el('p', {}, `This move contains ${boxCount} box${boxCount === 1 ? '' : 'es'} and ${itemCount} item${itemCount === 1 ? '' : 's'}.`),
        el('p', { class: 'modal-section-label' }, 'Box numbers on merge'),
        radioGroup,
      ),
      [
        { label: 'Merge with current boxes', value: 'merge', cls: 'btn btn-secondary' },
        { label: 'Replace all current boxes', value: 'replace', cls: 'btn btn-danger' },
        { label: 'Cancel', value: null, cls: 'btn btn-secondary' },
      ],
    );
    if (mode === null) return; // cancelled
    try {
      await executeImport(parsed, mode, selectedNumberMode);
    } catch (err) {
      showToast(err.message || 'Failed to load move.', true);
    }
  };
  input.click();
}

export function renderMoveControls() {
  return [
    el('button', { class: 'icon-btn move-save-btn', title: 'Save move (export all boxes and items to a file)', onclick: exportMove }, '💾'),
    el('button', { class: 'icon-btn move-load-btn', title: 'Load move (import boxes and items from a file)', onclick: loadMove }, '📥'),
  ];
}
