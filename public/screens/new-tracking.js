import { state } from '../state.js';
import { el, setFieldError } from '../dom.js';
import { navigate, goBack } from '../navigation.js';
import { getBox, getTrackingNumbers, searchBoxesByNumberOrContents } from '../data.js';
import { renderHeader } from '../header.js';
import { api } from '../api.js';
import { showToast } from '../toast.js';

// ---------- Add tracking number screen ----------
//
// Enter a tracking number, pick which boxes to attach it to (search by box
// number or contents), and save. The same number may be tracked by several
// boxes; boxes that already have the number are marked and skipped on save.

export function renderNewTracking(root) {
  const header = renderHeader({ title: 'Add Tracking Number' });
  const main = el('main', { class: 'main' });

  // Tracking number input.
  const tnInput = el('input', { type: 'text', placeholder: 'Tracking number *', autocomplete: 'off' });
  const errorEl = el('div', { class: 'error-text' });

  // Box picker.
  const searchInput = el('input', { type: 'text', placeholder: 'Search boxes by number or contents…', autocomplete: 'off' });
  const selectAllCb = el('input', { type: 'checkbox' });
  const countEl = el('span', { class: 'tracking-pick-count' });
  const listContainer = el('div', { class: 'box-list' });

  // Selected box ids. Kept in a Set (not just checkbox state) so the
  // selection survives re-renders triggered by typing in the search or
  // tracking number fields.
  const selected = new Set();

  function visibleBoxes() { return searchBoxesByNumberOrContents(searchInput.value); }

  function renderPickRow(box, number) {
    const already = getTrackingNumbers(box).includes(number);
    if (already) selected.delete(box.id); // a box that has the number can't be (re-)selected
    const cb = el('input', { type: 'checkbox' });
    cb.checked = !already && selected.has(box.id);
    if (already) cb.disabled = true;

    const row = el('div', { class: 'box-row tracking-pick-row', 'data-box-id': box.id },
      cb,
      el('div', { class: 'row-number-badge' }, String(box.number)),
      el('div', { class: 'row-main' },
        el('div', { class: 'row-name' }, box.description || 'No description'),
        already ? el('span', { class: 'already-added-badge' }, 'Already added') : null,
      ),
      el('div', { class: 'row-count' }, `${box.items.length} item${box.items.length === 1 ? '' : 's'}`),
    );

    cb.addEventListener('change', () => {
      if (cb.checked) selected.add(box.id); else selected.delete(box.id);
      updateSelectAllState();
      updateSaveState();
    });
    // Clicking anywhere on the row toggles the checkbox (except the box itself).
    row.addEventListener('click', (e) => {
      if (cb.disabled || e.target === cb) return;
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event('change'));
    });

    return row;
  }

  function updateSelectAllState() {
    const number = tnInput.value.trim();
    const visible = visibleBoxes().filter((b) => !getTrackingNumbers(b).includes(number));
    if (visible.length === 0) {
      selectAllCb.checked = false;
      selectAllCb.indeterminate = false;
      return;
    }
    const checkedCount = visible.filter((b) => selected.has(b.id)).length;
    selectAllCb.checked = checkedCount === visible.length;
    selectAllCb.indeterminate = checkedCount > 0 && checkedCount < visible.length;
  }

  function updateSaveState() {
    countEl.textContent = `${selected.size} of ${state.data.boxes.length} selected`;
    saveBtn.disabled = !(tnInput.value.trim() !== '' && selected.size > 0);
  }

  function updateList() {
    const number = tnInput.value.trim();
    listContainer.innerHTML = '';
    if (state.data.boxes.length === 0) {
      listContainer.append(el('div', { class: 'empty-state' }, 'No boxes yet.', el('br'), 'Create a box first.'));
    } else {
      const boxes = visibleBoxes();
      if (boxes.length === 0) {
        listContainer.append(el('div', { class: 'empty-state' }, 'No boxes match that search.'));
      } else {
        for (const box of boxes) listContainer.append(renderPickRow(box, number));
      }
    }
    updateSelectAllState();
    updateSaveState();
  }

  const saveBtn = el('button', { class: 'btn btn-primary', onclick: saveTracking, disabled: true }, 'Save');

  async function saveTracking() {
    const number = tnInput.value.trim();
    if (number === '') return setFieldError(errorEl, 'Tracking number is required.');
    errorEl.textContent = '';
    if (selected.size === 0) return setFieldError(errorEl, 'Select at least one box.');

    saveBtn.disabled = true;
    let added = 0;
    let skipped = 0;
    for (const id of selected) {
      try {
        await api(`/api/boxes/${id}/tracking-numbers`, 'POST', { number });
        const box = getBox(id);
        if (!box.trackingNumbers.includes(number)) box.trackingNumbers.push(number);
        added++;
      } catch (err) {
        // A box that already has this number is skipped, not an error.
        if (err.message === 'Tracking number already added to this box.') skipped++;
        else throw err;
      }
    }
    saveBtn.disabled = false;

    if (added > 0) {
      showToast(skipped > 0
        ? `Added to ${added} box${added === 1 ? '' : 'es'} (${skipped} already had it)`
        : `Tracking number added to ${added} box${added === 1 ? '' : 'es'}`);
      // Jump to the tracking number's page so the user can see every box that now tracks it.
      navigate({ name: 'tracking', trackingNumber: number });
    } else {
      showToast('All selected boxes already have this tracking number.', true);
    }
  }

  tnInput.addEventListener('input', () => { errorEl.textContent = ''; updateList(); });
  searchInput.addEventListener('input', () => updateList());
  selectAllCb.addEventListener('change', () => {
    const number = tnInput.value.trim();
    for (const box of visibleBoxes()) {
      if (getTrackingNumbers(box).includes(number)) continue; // already added -> skip
      if (selectAllCb.checked) selected.add(box.id); else selected.delete(box.id);
    }
    updateList();
  });

  main.append(
    el('section', { class: 'box-info-card' },
      el('h2', { class: 'card-title' }, 'Add a tracking number'),
      el('div', { class: 'form-row' },
        el('div', { class: 'form-field' }, el('label', {}, 'Tracking number *'), tnInput, errorEl),
      ),
    ),
    el('section', { class: 'tracking-section' },
      el('div', { class: 'tracking-pick-header' },
        el('div', { class: 'tracking-pick-search' }, searchInput),
        el('label', { class: 'select-all-label' }, selectAllCb, 'Select all'),
        countEl,
      ),
      listContainer,
      el('div', { style: 'margin-top: 18px; display:flex; gap: 10px;' },
        saveBtn,
        el('button', { class: 'btn btn-secondary', onclick: goBack }, 'Cancel'),
      ),
    ),
  );

  updateList();
  root.append(header, main);
}
