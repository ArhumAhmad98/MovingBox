import { fmtCad } from './data.js';

// ---------- Shared controls ----------

export function wireQuantityStepper(qtyInput, valInput, totalDisplay) {
  function updateTotal() {
    const q = Number(qtyInput.value);
    const v = Number(valInput.value);
    totalDisplay.textContent = (Number.isFinite(q) && Number.isFinite(v)) ? fmtCad(Math.round(q * v * 100) / 100) : fmtCad(0);
  }
  function stepQty(delta) {
    let q = Number(qtyInput.value);
    if (!Number.isInteger(q)) q = 1;
    qtyInput.value = String(Math.max(1, q + delta));
    updateTotal();
  }
  qtyInput.addEventListener('input', updateTotal);
  valInput.addEventListener('input', updateTotal);
  return { stepQty };
}
