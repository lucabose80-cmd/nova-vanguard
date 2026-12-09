import { serialize, deserialize } from './engine.js';

const KEY = 'nova-vanguard-save-v1';

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? deserialize(raw) : null;
  } catch {
    return null;
  }
}

export function saveGame(state) {
  try {
    localStorage.setItem(KEY, serialize(state));
  } catch {
    // Speicher voll oder gesperrt: still ignorieren
  }
}

export function deleteSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
