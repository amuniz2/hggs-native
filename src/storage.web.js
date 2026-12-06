import { emptyPantry, } from './model';

const key = 'hggs-native.pantry';

export async function readPantry() {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw)  : emptyPantry;
}

export async function writePantry(state) {
  localStorage.setItem(key, JSON.stringify(state));
}
