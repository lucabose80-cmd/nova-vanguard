import { getRig } from '../pixel/rig/rig.js';
import '../pixel/rig/devourer.js';
import { CORE_BROOD } from '../game/planetData.js';
import { ENEMY_TYPES, CORE_BOSS } from '../game/data.js';

const thumbs = new Map();
function url(id) {
  if (thumbs.has(id)) return thumbs.get(id);
  let u = null;
  try { u = getRig(id).idle[0].img.toDataURL(); } catch { /* ohne Grafik */ }
  thumbs.set(id, u);
  return u;
}
const nameOf = (id) => (id === CORE_BOSS.sprite ? CORE_BOSS.name : ENEMY_TYPES[id]?.name ?? id);

/** Kernfresser auf einer Kollapskern-Welt, zugeklappt (Handy: eine Zeile, Rest auf Tippen). */
export default function CoreBrood() {
  return (
    <details className="core-brood">
      <summary>🕳️ Hier hausen die Kernfresser</summary>
      <div className="wave-foes">
        {CORE_BROOD.map((id) => { const u = url(id); return u ? <img key={id} src={u} alt={nameOf(id)} title={nameOf(id)} draggable="false" /> : null; })}
      </div>
      <div className="muted">Schwere Treffer, Schwerkraftsog (Panzerung) und Ladeangriffe der Kernmutter: Durchschlag und Unterbrechen helfen.</div>
    </details>
  );
}
