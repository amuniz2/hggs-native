import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeBackup, encodeBackup, mergeBackup } from '../src/backup.ts';
import { emptyPantry, removeStore, renameLocation, shoppingGroups, shoppingText } from '../src/model.ts';

const legacy = {
  groceryStores: [{ id: 71, name: 'Grocer', aisles: {}, sections: {} }],
  groceryStoreAisles: [{ storeId: 71, aisle: '10' }, { storeId: 71, aisle: '2' }],
  groceryStoreSections: [],
  groceryStoreLocations: [{ id: 51, storeId: 71, aisle: '2', section: 'Cereal' }],
  pantryItemLocations: [{ pantryItemId: 22, groceryStoreLocationId: 51 }],
  pantryItems: [{ id: 22, name: 'Oats', description: 'Steel cut', units: 'bags',
    defaultQuantity: 1, quantityNeeded: 2, need: 1, inCart: 0, locations: [] }],
  activeStoreId: 71
};

test('double-encoded Cordova backups merge with remapped locations and round-trip', () => {
  const decoded = decodeBackup(JSON.stringify(JSON.stringify(legacy)));
  assert.deepEqual(decoded.items[0].locations, [{ storeId: 71, aisle: '2', section: 'Cereal' }]);
  const saved = mergeBackup(emptyPantry, decoded);
  assert.equal(saved.activeStoreId, 1);
  assert.equal(saved.items[0].locations[0].storeId, 1);
  assert.deepEqual(mergeBackup(saved, decoded), saved);
  assert.deepEqual(decodeBackup(encodeBackup(saved)), saved);
});

test('renaming a store aisle updates shopping groups, and deleting the store keeps items', () => {
  const saved = decodeBackup(JSON.stringify(legacy));
  const renamed = renameLocation(saved, saved.stores[0], 'aisle', '2', '3');
  const groups = shoppingGroups(renamed);
  assert.equal(groups[0].title, 'Aisle 3 · Cereal');
  assert.match(shoppingText(groups), /Oats — 2 bags/);
  const withoutStore = removeStore(renamed, 71);
  assert.equal(withoutStore.activeStoreId, null);
  assert.deepEqual(withoutStore.items[0].locations, []);
});

test('invalid store references are rejected before changing the pantry', () => {
  assert.throws(() => decodeBackup(JSON.stringify({
    ...legacy, groceryStores: []
  })), /missing store/);
});
