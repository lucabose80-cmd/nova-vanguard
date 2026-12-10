// Kurzschreibweise wie in Idle-Spielen üblich: K, M, B, T, dann Qa, Qi, Sx … (je x1000).
// Ab dem Ende der Liste wissenschaftliche Schreibweise (z. B. 1,2e45).
const UNITS = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

// Zahlen-Schreibweise (Option): 'short' = 1,2M, 'sci' = 1,2e6, 'full' = 1.234.567
export const NOTATIONS = [
  { id: 'short', label: '1,2M' },
  { id: 'sci', label: '1,2e6' },
  { id: 'full', label: '1.234.567' },
];
const NOTATION_KEY = 'nova-vanguard-notation';
let notation = 'short';
try {
  const saved = localStorage.getItem(NOTATION_KEY);
  if (NOTATIONS.some((x) => x.id === saved)) notation = saved;
} catch { /* ignore */ }

export const getNotation = () => notation;
export function setNotation(id) {
  if (!NOTATIONS.some((x) => x.id === id)) return;
  notation = id;
  try { localStorage.setItem(NOTATION_KEY, id); } catch { /* ignore */ }
}

export function fmt(n) {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '0';
  if (n < 0) return `−${fmt(-n)}`;
  const v = Math.floor(n);
  if (v < 10000) return v.toLocaleString('de-DE');
  if (notation === 'sci') return v.toExponential(2).replace('.', ',').replace('e+', 'e');
  if (notation === 'full' && v < 1e15) return v.toLocaleString('de-DE');
  let x = v;
  let i = -1;
  while (x >= 1000 && i < UNITS.length - 1) {
    x /= 1000;
    i++;
  }
  if (x >= 1000) return v.toExponential(1).replace('.', ',').replace('e+', 'e');
  // 999,95 würde zu "1000,0" gerundet: dann eine Einheit höher
  if (x.toFixed(x < 100 ? 1 : 0) === '1000' && i < UNITS.length - 1) {
    x /= 1000;
    i++;
  }
  return `${x.toFixed(x < 100 ? 1 : 0).replace('.', ',')}${UNITS[i]}`;
}

export function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h} Std. ${m} Min.`;
  if (m > 0) return `${m} Min.`;
  return `${Math.floor(sec)} Sek.`;
}
