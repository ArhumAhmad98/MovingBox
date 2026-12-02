import { state } from './state.js';
import { renderHome } from './screens/home.js';
import { renderBox } from './screens/box.js';
import { renderItem } from './screens/item.js';
import { renderCategory } from './screens/category.js';
import { renderSearch } from './screens/search.js';
import { renderNewBox } from './screens/new-box.js';
import { renderNewItem } from './screens/new-item.js';
import { renderNewTracking } from './screens/new-tracking.js';
import { renderTracking } from './screens/tracking.js';

// ---------- Router / render ----------

export function render() {
  const app = document.getElementById('app');
  app.innerHTML = '';
  if (state.view.name === 'home') renderHome(app);
  else if (state.view.name === 'box') renderBox(app);
  else if (state.view.name === 'item') renderItem(app);
  else if (state.view.name === 'category') renderCategory(app);
  else if (state.view.name === 'search') renderSearch(app);
  else if (state.view.name === 'newBox') renderNewBox(app);
  else if (state.view.name === 'newItem') renderNewItem(app);
  else if (state.view.name === 'newTracking') renderNewTracking(app);
  else if (state.view.name === 'tracking') renderTracking(app);
}
