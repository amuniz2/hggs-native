 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; } 







export const emptyPantry = { items: [], stores: [], activeStoreId: null };

export const blankItem = () => ({
  id: 0, name: '', description: '', units: '', defaultQuantity: 1, quantityNeeded: 1,
  need: true, inCart: false, default: false, locations: []
});

export function nextId(rows) {
  return rows.reduce((highest, row) => Math.max(row.id, highest), 0) + 1;
}

export function matches(item, query) {
  return [item.name, item.description, item.barcode].some(value =>
    _optionalChain([value, 'optionalAccess', _ => _.toLocaleLowerCase, 'call', _2 => _2(), 'access', _3 => _3.includes, 'call', _4 => _4(query.trim().toLocaleLowerCase())]));
}

export function sortByName(rows) {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function storeLayout(state, store) {
  return {
    ...state,
    stores: [...state.stores.filter(candidate => candidate.id !== store.id), store]
  };
}

export function renameLocation(state, store, field, oldName, name) {
  const list = field === 'aisle' ? 'aisles' : 'sections';
  return {
    ...storeLayout(state, { ...store, [list]: store[list].map(value => value === oldName ? name : value) }),
    items: state.items.map(item => ({
      ...item, locations: item.locations.map(location => location.storeId === store.id && location[field] === oldName
        ? { ...location, [field]: name } : location)
    }))
  };
}

export function locationUsed(state, storeId, field, name) {
  return state.items.some(item => item.locations.some(location => location.storeId === storeId && location[field] === name));
}

export function removeStore(state, storeId) {
  return {
    stores: state.stores.filter(store => store.id !== storeId),
    items: state.items.map(item => ({...item, locations: item.locations.filter(location => location.storeId !== storeId)})),
    activeStoreId: state.activeStoreId === storeId ? null : state.activeStoreId
  };
}

 

export function shoppingGroups(state, query = '') {
  const groups = new Map();
  const storeId = state.activeStoreId;
  for (const item of sortByName(state.items)) {
    if (!item.need || item.inCart || !matches(item, query)) continue;
    const locations = storeId === null ? [] : item.locations.filter(location => location.storeId === storeId);
    if (storeId !== null && !locations.length) continue;
    for (const location of locations.length ? locations : [undefined]) {
      const key = JSON.stringify([_nullishCoalesce(_optionalChain([location, 'optionalAccess', _5 => _5.aisle]), () => ( '')), _nullishCoalesce(_optionalChain([location, 'optionalAccess', _6 => _6.section]), () => ( ''))]);
      const title = [_optionalChain([location, 'optionalAccess', _7 => _7.aisle]) && `Aisle ${location.aisle}`, _optionalChain([location, 'optionalAccess', _8 => _8.section])].filter(Boolean).join(' · ') || 'Other';
      const group = _nullishCoalesce(groups.get(key), () => ( { key, title, items: [], location }));
      if (!group.items.some(row => row.id === item.id)) group.items.push(item);
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => Number(a.title === 'Other') - Number(b.title === 'Other')
    || a.title.localeCompare(b.title, undefined, { numeric: true }));
}

export function shoppingText(groups, storeName) {
  return [storeName ? `Shopping list — ${storeName}` : 'Shopping list', ...groups.map(group =>
    [group.title, ...group.items.map(item => `${item.inCart ? '✓' : '•'} ${item.name} — ${item.quantityNeeded}${item.units ? ' ' + item.units : ''}`)].join('\n')
  )].join('\n\n');
}
