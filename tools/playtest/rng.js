// Reproduzierbarer Zufall: mulberry32. install() ersetzt Math.random, damit auch
// IDs und Namen in der Engine pro Seed gleich bleiben.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const original = Math.random;
export function install(seed) {
  const r = mulberry32(seed);
  Math.random = r;
  return r;
}
export function restore() {
  Math.random = original;
}
