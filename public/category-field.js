import { el } from './dom.js';
import { getCategories } from './data.js';

// ---------- Category field (live search over existing categories) ----------

// Returns the input element. The dropdown of matching category names is
// rendered below it; picking a suggestion fills the input. Free text that
// matches nothing is kept as-is and becomes a new category on save.
export function renderCategoryField(parentEl, initialValue) {
  const input = el('input', { type: 'text', placeholder: 'Category (optional)', value: initialValue });
  const dropdown = el('div', { class: 'category-dropdown' });
  const field = el('div', { class: 'category-field' }, input, dropdown);
  parentEl.append(field);

  function renderSuggestions(query) {
    dropdown.innerHTML = '';
    if (query === '') {
      dropdown.classList.remove('visible');
      return;
    }
    const all = getCategories();
    // query === null means "show everything" (field focused, empty value).
    const matches = query === null ? all : all.filter((name) => name.toLowerCase().includes(query));
    if (matches.length === 0) {
      dropdown.append(el('div', { class: 'category-dropdown-empty' }, 'No matching categories'));
    } else {
      for (const name of matches) {
        const row = el('div', {
          class: 'category-suggestion',
          onclick: () => { input.value = name; dropdown.classList.remove('visible'); },
        }, name);
        dropdown.append(row);
      }
    }
    dropdown.classList.add('visible');
  }

  input.addEventListener('input', () => renderSuggestions(input.value.trim()));
  // Only show the dropdown on focus when there are existing categories to suggest.
  input.addEventListener('focus', () => {
    if (getCategories().length > 0) renderSuggestions(input.value.trim() || null);
  });

  return input;
}
