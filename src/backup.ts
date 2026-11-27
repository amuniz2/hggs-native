import { blankItem, nextId, type Item, type Location, type Pantry, type Store } from './model.ts';

type Row = Record<string, unknown>;
function record(value: unknown): Row {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid HGGS backup record.');
  return value as Row;
}
function rows(value: unknown, optional = false): Row[] {
  if (value == null && optional) return [];
  if (!Array.isArray(value)) throw new Error('This is not a complete HGGS backup.');
  return value.map(record);
}
function id(value: unknown) {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1) throw new Error('A backup record has an invalid ID.');
  return n;
}
const string = (value: unknown) => typeof value === 'string' ? value : '';
const quantity = (value: unknown, fallback: number) => {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
};
const flag = (value: unknown, fallback = false) => value == null ? fallback : [true, 1, '1', 'true'].includes(value as boolean);
const unique = (values: string[]) => [...new Set(values.filter(Boolean))];
const stringArray = (value: unknown) => Array.isArray(value) ? value.map(string) : [];
const sameLocation = (a: Location, b: Location) => a.storeId === b.storeId && a.aisle === b.aisle && a.section === b.section;

export function decodeBackup(text: string): Pantry {
  let payload: unknown = JSON.parse(text.replace(/^\uFEFF/, ''));
  // The Cordova exporter JSON-encodes the JSON string again before writing.
  if (typeof payload === 'string') payload = JSON.parse(payload);
  const backup = record(payload);
  const aisleRows = rows(backup.groceryStoreAisles, true);
  const sectionRows = rows(backup.groceryStoreSections, true);
  const stores: Store[] = rows(backup.groceryStores).map(store => {
    const storeId = id(store.id);
    return {
      id: storeId, name: string(store.name),
      aisles: unique([...stringArray(store.aisles), ...aisleRows.filter(row => id(row.storeId) === storeId).map(row => string(row.aisle))]),
      sections: unique([...stringArray(store.sections), ...sectionRows.filter(row => id(row.storeId) === storeId).map(row => string(row.section))])
    };
  });
  const storesById = new Map(stores.map(store => [store.id, store]));
  const locationsById = new Map(rows(backup.groceryStoreLocations, true).map(location => [id(location.id), location]));
  const links = rows(backup.pantryItemLocations, true);
  const items: Item[] = rows(backup.pantryItems).map(row => {
    const itemId = id(row.id);
    const locations: Location[] = [];
    const linked = links.filter(link => id(link.pantryItemId) === itemId).map(link => {
      const location = locationsById.get(id(link.groceryStoreLocationId));
      if (!location) throw new Error('A pantry item refers to a missing store location.');
      return location;
    });
    for (const entry of [...rows(row.locations, true), ...linked]) {
      const location = { storeId: id(entry.storeId), aisle: string(entry.aisle), section: string(entry.section) };
      const store = storesById.get(location.storeId);
      if (!store) throw new Error('A pantry item refers to a missing store.');
      if (!locations.some(old => sameLocation(old, location))) locations.push(location);
      store.aisles = unique([...store.aisles, location.aisle]);
      store.sections = unique([...store.sections, location.section]);
    }
    const defaultQuantity = quantity(row.defaultQuantity, 1);
    return {
      ...blankItem(), id: itemId, name: string(row.name), description: string(row.description),
      units: string(row.units), defaultQuantity, quantityNeeded: quantity(row.quantityNeeded, defaultQuantity),
      need: flag(row.need, true), inCart: flag(row.inCart), locations,
      barcode: string(row.barcode) || undefined
    };
  });
  if (storesById.size !== stores.length || new Set(items.map(item => item.id)).size !== items.length
    || [...stores, ...items].some(entry => !entry.name.trim())) {
    throw new Error('The backup contains a duplicate ID or a missing name.');
  }
  const activeStoreId = typeof backup.activeStoreId === 'number' && storesById.has(backup.activeStoreId)
    ? backup.activeStoreId : null;
  return { items, stores, activeStoreId };
}

export function encodeBackup(state: Pantry) {
  const groceryStoreLocations: (Location & { id: number; storeName: string })[] = [];
  const pantryItemLocations: { pantryItemId: number; groceryStoreLocationId: number }[] = [];
  for (const item of state.items) {
    for (const location of item.locations) {
      let stored = groceryStoreLocations.find(row => sameLocation(row, location));
      if (!stored) {
        stored = { ...location, id: groceryStoreLocations.length + 1,
          storeName: state.stores.find(store => store.id === location.storeId)?.name ?? '' };
        groceryStoreLocations.push(stored);
      }
      pantryItemLocations.push({ pantryItemId: item.id, groceryStoreLocationId: stored.id });
    }
  }
  return JSON.stringify({
    groceryStores: state.stores.map(store => ({...store, locations: []})),
    groceryStoreAisles: state.stores.flatMap(store => store.aisles.map(aisle => ({ storeId: store.id, aisle }))),
    groceryStoreSections: state.stores.flatMap(store => store.sections.map(section => ({ storeId: store.id, section }))),
    pantryItems: state.items.map(({ photoUri, locations, ...item }) => ({ ...item, locations: [] })),
    groceryStoreLocations, pantryItemLocations, activeStoreId: state.activeStoreId
  }, null, 2);
}

export function mergeBackup(current: Pantry, backup: Pantry): Pantry {
  const stores = [...current.stores];
  const items = [...current.items];
  const storeIds = new Map<number, number>();
  for (const imported of backup.stores) {
    const index = stores.findIndex(store => store.name === imported.name);
    const existing = stores[index];
    const store = { ...imported, id: existing?.id ?? nextId(stores),
      aisles: unique([...(existing?.aisles ?? []), ...imported.aisles]),
      sections: unique([...(existing?.sections ?? []), ...imported.sections]) };
    if (existing) stores[index] = store;
    else stores.push(store);
    storeIds.set(imported.id, store.id);
  }
  for (const imported of backup.items) {
    const index = items.findIndex(item => item.name === imported.name);
    const existing = items[index];
    const locations = [...(existing?.locations ?? [])];
    for (const source of imported.locations) {
      const storeId = storeIds.get(source.storeId);
      if (storeId === undefined) throw new Error('A backup item refers to a missing store.');
      const location = { ...source, storeId };
      if (!locations.some(old => sameLocation(old, location))) locations.push(location);
    }
    const item = { ...imported, id: existing?.id ?? nextId(items), locations,
      ...(existing?.photoUri ? { photoUri: existing.photoUri } : {}),
      barcode: imported.barcode ?? existing?.barcode };
    if (existing) items[index] = item;
    else items.push(item);
  }
  return { items, stores, activeStoreId: current.activeStoreId
    ?? (backup.activeStoreId === null ? null : storeIds.get(backup.activeStoreId) ?? null) };
}
