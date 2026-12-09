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

// Spielstand als Text-Code (Base64, Unicode-sicher) zum Sichern oder Umziehen auf ein anderes Gerät
const CODE_PREFIX = 'NV1:';

export function exportCode(state) {
  const bytes = new TextEncoder().encode(serialize(state));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return CODE_PREFIX + btoa(bin);
}

/** Liest einen Code (oder rohes JSON). Gibt den Spielstand oder null zurück. */
export function importCode(text) {
  const raw = String(text ?? '').replace(/\s+/g, '');
  if (!raw) return null;
  try {
    if (raw.startsWith('{')) return deserialize(raw);
    const b64 = raw.startsWith(CODE_PREFIX) ? raw.slice(CODE_PREFIX.length) : raw;
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return deserialize(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}
