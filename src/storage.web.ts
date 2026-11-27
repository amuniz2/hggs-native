import { emptyPantry, type Pantry } from './model';

const key = 'hggs-native.pantry';

export async function readPantry(): Promise<Pantry> {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) as Pantry : emptyPantry;
}

export async function writePantry(state: Pantry) {
  localStorage.setItem(key, JSON.stringify(state));
}
