// Schalter „Raumkampf-Szene (Test)“: zeigt im Kampf-Tab Schiffe statt Bodenkampf. Nur Darstellung, die Spiellogik bleibt gleich.
// Gespeichert in localStorage, Standard: aus (Bodenkampf bleibt unverändert, bis der Owner umschaltet).
const LS_KEY = 'nova-vanguard-space-combat';
const listeners = new Set();
let enabled = false;
try { enabled = localStorage.getItem(LS_KEY) === 'on'; } catch { /* ignore */ }
export const spaceCombatEnabled = () => enabled;
export const onSpaceCombatSetting = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export function setSpaceCombatEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem(LS_KEY, enabled ? 'on' : 'off'); } catch { /* ignore */ }
  listeners.forEach((f) => f(enabled));
}
