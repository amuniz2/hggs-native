export type Store = { id: number; name: string; aisles: string[]; sections: string[] };
export type Location = { storeId: number; aisle: string; section: string };
export type Item = {
  id: number; name: string; description: string; units: string;
  defaultQuantity: number; quantityNeeded: number; need: boolean; inCart: boolean;
  locations: Location[]; barcode?: string; photoUri?: string, default: boolean;
};
export type Pantry = { items: Item[]; stores: Store[]; activeStoreId: number | null };
export const emptyPantry: Pantry = { items: [], stores: [], activeStoreId: null };

export const blankItem = (): Item => ({
  id: 0, name: '', description: '', units: '', defaultQuantity: 1, quantityNeeded: 1,
  need: true, inCart: false, default: false, locations: []
});

export function nextId(rows: { id: number }[]) {
  return rows.reduce((highest, row) => Math.max(row.id, highest), 0) + 1;
}

export function matches(item: Item, query: string) {
  return [item.name, item.description, item.barcode].some(value =>
    value?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
}

export function sortByName<T extends {name:string}>(rows: T[]) {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

export function storeLayout(state: Pantry, store: Store): Pantry {
  return {
    ...state,
    stores: [...state.stores.filter(candidate => candidate.id !== store.id), store]
  };
}

export function renameLocation(state: Pantry, store: Store, field: 'aisle' | 'section', oldName: string, name: string) {
  const list = field === 'aisle' ? 'aisles' : 'sections';
  return {
    ...storeLayout(state, { ...store, [list]: store[list].map(value => value === oldName ? name : value) }),
    items: state.items.map(item => ({
      ...item, locations: item.locations.map(location => location.storeId === store.id && location[field] === oldName
        ? { ...location, [field]: name } : location)
    }))
  };
}

export function locationUsed(state: Pantry, storeId: number, field: 'aisle' | 'section', name: string) {
  return state.items.some(item => item.locations.some(location => location.storeId === storeId && location[field] === name));
}

export function removeStore(state: Pantry, storeId: number): Pantry {
  return {
    stores: state.stores.filter(store => store.id !== storeId),
    items: state.items.map(item => ({...item, locations: item.locations.filter(location => location.storeId !== storeId)})),
    activeStoreId: state.activeStoreId === storeId ? null : state.activeStoreId
  };
}

export type ShoppingGroup = { key: string; title: string; items: Item[]; location?: Location };

export function shoppingGroups(state: Pantry, query = ''): ShoppingGroup[] {
  const groups = new Map<string, ShoppingGroup>();
  const storeId = state.activeStoreId;
  for (const item of sortByName(state.items)) {
    if (!item.need || item.inCart || !matches(item, query)) continue;
    const locations = storeId === null ? [] : item.locations.filter(location => location.storeId === storeId);
    if (storeId !== null && !locations.length) continue;
    for (const location of locations.length ? locations : [undefined]) {
      const key = JSON.stringify([location?.aisle ?? '', location?.section ?? '']);
      const title = [location?.aisle && `Aisle ${location.aisle}`, location?.section].filter(Boolean).join(' · ') || 'Other';
      const group = groups.get(key) ?? { key, title, items: [], location };
      if (!group.items.some(row => row.id === item.id)) group.items.push(item);
      groups.set(key, group);
    }
  }
  return [...groups.values()].sort((a, b) => Number(a.title === 'Other') - Number(b.title === 'Other')
    || a.title.localeCompare(b.title, undefined, { numeric: true }));
}

export function shoppingText(groups: ShoppingGroup[], storeName?: string) {
  return [storeName ? `Shopping list — ${storeName}` : 'Shopping list', ...groups.map(group =>
    [group.title, ...group.items.map(item => `${item.inCart ? '✓' : '•'} ${item.name} — ${item.quantityNeeded}${item.units ? ' ' + item.units : ''}`)].join('\n')
  )].join('\n\n');
}
