// Testseite für die Raumkampf-Szene: SpaceCombat mit einem simulierten Kampf (ohne Spielstand, ohne Login).
import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import SpaceCombat from '../pixel/SpaceCombat.jsx';
import { APP_VERSION } from '../version.js';
import { makeFleet, FOE_FAMILIES } from '../pixel/space/spaceLayout.js';
import { CRUISER_TYPES, CRUISER_TYPE_IDS, ALL_LOOKS } from '../game/shipData.js';

const ROSTER = ['soldier', 'guardian', 'sniper', 'engineer', 'hunter', 'medic'].map((classId, i) => ({ id: `c${i}`, name: classId, classId, origin: 'terran' }));
// je Gegnerfamilie: kleine, große Gegner und Boss (Sprites wie in data.js)
const FOES = {
  rust: { name: 'Plünderer', sprites: ['scrapbot', 'raiderGrunt', 'raiderHeavy'], boss: 'raider' },
  crystal: { name: 'Kristall', sprites: ['shardling', 'crystalBrute', 'prismGuard'], boss: 'crystalTyrant' },
  brood: { name: 'Brut', sprites: ['bogCrawler', 'bogMutant', 'hiveGuard'], boss: 'hiveQueen' },
  ash: { name: 'Asche', sprites: ['ashCultist', 'magmaBrute', 'ashPriest'], boss: 'emberLord' },
  factory: { name: 'Fabrik', sprites: ['sentryBot', 'heavyMech', 'eliteDroid'], boss: 'warforge' },
};
const LOOK_NAMES = { terran: 'Legion', android: 'Androiden', xeno: 'Xeno', pirate: 'Piraten', order: 'Orden', helix: 'Helix' };

function Demo() {
  const [boss, setBoss] = useState(false);
  const [type, setType] = useState('line');
  const [count, setCount] = useState(1); // Zahl der Kreuzer (Typen reihum ab dem gewählten)
  const [quest, setQuest] = useState(false); // kurze Variante
  const [look, setLook] = useState('terran'); // Fraktions-Look der eigenen Flotte
  const [fam, setFam] = useState('rust'); // Gegnerfamilie
  const [game, setGame] = useState(null);
  useEffect(() => {
    let n = 0, hp = 1, gap = 0;
    const id = setInterval(() => {
      if (gap > 0) { gap -= 0.1; setGame((g) => ({ ...g, battle: { ...g.battle, spawnIn: gap > 0 ? gap : 0, enemy: { ...g.battle.enemy, hp: 0 } } })); return; }
      hp -= (boss ? 0.012 : 0.03);
      if (hp <= 0) { hp = 1; n += 1; gap = 1.2; }
      setGame({ team: ROSTER.map((c) => c.id), roster: ROSTER, battle: { spawnIn: 0, recoverIn: 0, enemy: { sprite: boss ? FOES[fam].boss : FOES[fam].sprites[n % 3], name: boss ? `${FOES[fam].name}-Boss` : `${FOES[fam].name} ${n % 3 + 1}`, maxHp: 100 + n * (boss ? 50 : 0), hp: Math.max(0, hp) * (100 + n * (boss ? 50 : 0)), boss } } });
    }, 100);
    return () => clearInterval(id);
  }, [boss, fam]);
  if (!game) return null;
  return (
    <main>
      <h1>Raumkampf-Test</h1>
      <p>Simulierter Kampf, Stand {APP_VERSION}. Keine Charaktere im Bild.</p>
      <div className="arena">
        <SpaceCombat game={game} fleet={makeFleet(count, type, look)} short={quest} />
        <div className="scene-hud">{game.battle.enemy.name}</div>
      </div>
      <div className="row">
        {CRUISER_TYPE_IDS.map((id) => (
          <button type="button" key={id} className={type === id ? 'on' : ''} onClick={() => { setType(id); setQuest(false); }}>{CRUISER_TYPES[id].short}</button>
        ))}
      </div>
      <div className="row">
        {[1, 2, 4, 6].map((n) => (
          <button type="button" key={n} className={!quest && count === n ? 'on' : ''} onClick={() => { setCount(n); setQuest(false); }}>{n} Kreuzer</button>
        ))}
        <button type="button" className={quest ? 'on' : ''} onClick={() => setQuest(true)}>Kurze Quest</button>
      </div>
      <div className="row">
        {ALL_LOOKS.map((id) => <button type="button" key={id} className={look === id ? 'on' : ''} onClick={() => setLook(id)}>{LOOK_NAMES[id]}</button>)}
      </div>
      <div className="row">
        {FOE_FAMILIES.map((id) => <button type="button" key={id} className={fam === id ? 'on' : ''} onClick={() => setFam(id)}>{FOES[id].name}</button>)}
      </div>
      <div className="row"><button type="button" onClick={() => setBoss(!boss)}>{boss ? 'Normale Gegner' : 'Boss-Kampf'}</button></div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<StrictMode><Demo /></StrictMode>);
