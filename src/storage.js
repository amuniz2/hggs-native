import { openDatabaseAsync } from 'expo-sqlite';
import { emptyPantry, } from './model';

let database;
async function open() {
  database ??= openDatabaseAsync('hggs-native.db').then(async db => {
    await db.execAsync('CREATE TABLE IF NOT EXISTS pantry (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)');
    return db;
  });
  try {
    return await database;
  } catch (error) {
    database = undefined;
    throw error;
  }
}

export async function readPantry() {
  const db = await open();
  const row = await db.getFirstAsync('SELECT payload FROM pantry WHERE id = 1');
  return row ? JSON.parse(row.payload)  : emptyPantry;
}

export async function writePantry(state) {
  const db = await open();
  await db.runAsync('INSERT INTO pantry (id, payload) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload',
    JSON.stringify(state));
}
