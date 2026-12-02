// Shared mutable application state, kept in one object so every module can
// import a single binding and mutate it (ESM bindings cannot be reassigned).
export const state = {
  data: null, // { settings: { viewMode, theme }, boxes: [...] }
  // {name:'box', boxId} | {name:'item', boxId, itemId} | {name:'newBox'} | {name:'newItem', boxId} | {name:'category', categoryId} | {name:'tracking', trackingNumber} | {name:'newTracking'} | {name:'search', query}
  view: { name: 'home' },
  historyStack: [],
  // Per-screen sort selection. In-memory only (not persisted to data.json),
  // so it resets to the default on reload.
  sort: {
    home: { key: 'number', dir: 'asc' },
    box: { key: 'name', dir: 'asc' },
    category: { key: 'name', dir: 'asc' },
    tracking: { key: 'number', dir: 'asc' },
  },
};
