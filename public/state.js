// Shared mutable application state, kept in one object so every module can
// import a single binding and mutate it (ESM bindings cannot be reassigned).
export const state = {
  data: null, // { settings: { viewMode, theme }, boxes: [...] }
  // {name:'box', boxId} | {name:'item', boxId, itemId} | {name:'newBox'} | {name:'newItem', boxId} | {name:'category', categoryId}
  view: { name: 'home' },
  historyStack: [],
};
