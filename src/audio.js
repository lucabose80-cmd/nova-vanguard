// Sound und Musik, komplett per WebAudio erzeugt (keine Audio-Dateien, keine gekauften Assets).
// Einstellungen liegen im localStorage; ohne Tippen des Spielers startet der Browser kein Audio.
const KEY = 'nova-vanguard-audio';
let prefs = { sfx: true, music: false };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* ignore */ }

export const getAudio = () => ({ ...prefs });

let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;
const listeners = new Set();
export const onAudioChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function ensure() {
  if (ctx) return ctx.state === 'suspended' ? (ctx.resume?.(), ctx) : ctx;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}

function tone(freq, { at = 0, dur = 0.15, type = 'square', vol = 0.12, slideTo = null, dest = master } = {}) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest ?? master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Kurze Klänge je Ereignis
export const SOUNDS = {
  upgrade: () => { tone(440, { dur: 0.09 }); tone(660, { at: 0.08, dur: 0.12 }); },
  hire: () => { tone(330, { dur: 0.1, type: 'triangle' }); tone(495, { at: 0.1, dur: 0.1, type: 'triangle' }); tone(660, { at: 0.2, dur: 0.18, type: 'triangle' }); },
  claim: () => { tone(880, { dur: 0.08, type: 'triangle' }); tone(1320, { at: 0.07, dur: 0.16, type: 'triangle' }); },
  rally: () => tone(220, { dur: 0.5, type: 'sawtooth', slideTo: 880, vol: 0.1 }),
  boss: () => { tone(110, { dur: 0.5, type: 'sawtooth', vol: 0.14 }); tone(82, { at: 0.2, dur: 0.6, type: 'sawtooth', vol: 0.14 }); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, { at: i * 0.1, dur: 0.22, type: 'triangle' })),
  defeat: () => tone(300, { dur: 0.6, type: 'sawtooth', slideTo: 90, vol: 0.12 }),
  alert: () => { tone(740, { dur: 0.12 }); tone(740, { at: 0.2, dur: 0.12 }); },
};

export function play(name) {
  if (!prefs.sfx || typeof window === 'undefined') return;
  try { SOUNDS[name]?.(); } catch { /* ignore */ }
}

// Musik: ruhige Moll-Pentatonik, dazu ein tiefer Grundton, ein Ton alle ~1,8 s
const SCALE = [0, 3, 5, 7, 10, 12, 15];
const ROOT = 110;
function musicStep() {
  if (!prefs.music || document.visibilityState === 'hidden') return;
  const note = ROOT * Math.pow(2, SCALE[Math.floor(Math.random() * SCALE.length)] / 12) * (Math.random() < 0.4 ? 2 : 1);
  tone(note, { dur: 1.6, type: 'sine', vol: 0.05 });
  if (step % 4 === 0) tone(ROOT / 2, { dur: 7, type: 'triangle', vol: 0.045 });
  step++;
}
function syncMusic() {
  if (prefs.music && !musicTimer && typeof window !== 'undefined') {
    if (!ensure()) return;
    musicTimer = setInterval(musicStep, 1800);
    musicStep();
  } else if (!prefs.music && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function setAudio(patch) {
  prefs = { ...prefs, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  syncMusic();
  if (patch.sfx) play('claim');
  listeners.forEach((f) => f(getAudio()));
}

/** Nach dem ersten Tippen/Klicken Musik starten (Browser-Regel). */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  const go = () => { syncMusic(); window.removeEventListener('pointerdown', go); };
  window.addEventListener('pointerdown', go);
}
