import { state } from './state.js';
import { api } from './api.js';
import { showToast } from './toast.js';
import { getBox, getItem } from './data.js';
import { goToHome } from './navigation.js';
import { render } from './router.js';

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
