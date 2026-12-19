// Testseite für die Raumkampf-Szene: SpaceCombat mit einem simulierten Kampf (ohne Spielstand, ohne Login).
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import SpaceCombat from '../pixel/SpaceCombat.jsx';
import { APP_VERSION } from '../version.js';

const ROSTER = ['soldier', 'guardian', 'sniper', 'engineer', 'hunter', 'medic'].map((classId, i) => ({ id: `c${i}`, name: classId, classId, origin: 'terran' }));
const NAMES = ['Plünderer-Jäger', 'Rost-Korsar', 'Schrottkreuzer'];

function Demo() {
  const [boss, setBoss] = useState(false);
  const [mode, setMode] = useState('normal'); // normal | attack | quest
  const [game, setGame] = useState(null);
  useEffect(() => {
    let n = 0, hp = 1, gap = 0;
    const id = setInterval(() => {
      if (gap > 0) { gap -= 0.1; setGame((g) => ({ ...g, battle: { ...g.battle, spawnIn: gap > 0 ? gap : 0, enemy: { ...g.battle.enemy, hp: 0 } } })); return; }
      hp -= (boss ? 0.012 : 0.03);
      if (hp <= 0) { hp = 1; n += 1; gap = 1.2; }
      setGame({ team: ROSTER.map((c) => c.id), roster: ROSTER, battle: { spawnIn: 0, recoverIn: 0, enemy: { name: boss ? 'Plünderer-Boss' : NAMES[n % 3], maxHp: 100 + n * (boss ? 50 : 0), hp: Math.max(0, hp) * (100 + n * (boss ? 50 : 0)), boss } } });
    }, 100);
    return () => clearInterval(id);
  }, [boss]);
  if (!game) return null;
  return (
    <main>
      <h1>Raumkampf-Test</h1>
      <p>Simulierter Kampf, Stand {APP_VERSION}. Keine Charaktere im Bild.</p>
      <div className="arena">
        <SpaceCombat game={game} fleets={mode === 'attack' ? 2 : 1} short={mode === 'quest'} />
        <div className="scene-hud">{game.battle.enemy.name}</div>
      </div>
      <div className="row">
        <button type="button" onClick={() => setMode('normal')}>Standard</button>
        <button type="button" onClick={() => setMode('attack')}>Angriff (2 Verbände)</button>
        <button type="button" onClick={() => setMode('quest')}>Kurze Quest</button>
      </div>
      <div className="row"><button type="button" onClick={() => setBoss(!boss)}>{boss ? 'Normale Gegner' : 'Boss-Kampf'}</button></div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><Demo /></StrictMode>);
