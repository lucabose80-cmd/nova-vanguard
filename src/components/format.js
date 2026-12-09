export function fmt(n) {
  const v = Math.floor(n);
  if (v < 10000) return v.toLocaleString('de-DE');
  const units = ['K', 'M', 'B', 'T'];
  let x = v;
  let i = -1;
  while (x >= 1000 && i < units.length - 1) {
    x /= 1000;
    i++;
  }
  return `${x.toFixed(x < 100 ? 1 : 0).replace('.', ',')}${units[i]}`;
}

export function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h} Std. ${m} Min.`;
  if (m > 0) return `${m} Min.`;
  return `${Math.floor(sec)} Sek.`;
}
