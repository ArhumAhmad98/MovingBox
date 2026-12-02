import { el } from './dom.js';

// ---------- Modal ----------

export function showModal(title, body, buttons) {
  return new Promise((resolve) => {
    const overlay = el('div', { class: 'modal-overlay' },
      el('div', { class: 'modal', onclick: (e) => e.stopPropagation() },
        el('h2', { class: 'card-title' }, title),
        body,
        el('div', { class: 'modal-actions' },
          buttons.map((b) => el('button', {
            class: b.cls || 'btn btn-secondary',
            onclick: () => { close(); resolve(b.value); },
          }, b.label)),
        ),
      ),
    );
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    }
    function onKey(e) {
      if (e.key === 'Escape') { close(); resolve(null); }
    }
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) { close(); resolve(null); }
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
  });
}
