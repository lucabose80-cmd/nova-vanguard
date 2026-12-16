import { useState } from 'react';
import { WORLD, ZONES_PER_REGION } from '../game/data.js';
import * as D from '../game/dev.js';
import { fmt } from './format.js';
import * as S from '../game/season.js';
import { getPlayerCount, setPlayerCountSource, edgeCountFor, activeEdgeAt } from '../game/galaxySize.js';

/** Entwickler-/Cheat-Panel. Erscheint nur im Dev-Modus (?dev=1) als kleiner Knopf unten links. */
export default function DevPanel({ game, apply, dev, setDev, onOffline, onReset, onDisable }) {
  const [open, setOpen] = useState(false);
  const [planet, setPlanet] = useState(game.location.planet);
  const [region, setRegion] = useState(game.location.region);
  const [zone, setZone] = useState(game.location.zoneIndex);
  const [io, setIo] = useState('');
  const [msg, setMsg] = useState('');

  const p = WORLD.find((x) => x.id === planet) ?? WORLD[0];
  const say = (t) => { setMsg(t); setTimeout(() => setMsg(''), 2500); };
  const btn = (label, fn, cls = '') => (
    <button className={`btn btn-small ${cls}`} onClick={fn}>{label}</button>
  );

  if (!open) {
    return (
      <button className="dev-fab" onClick={() => setOpen(true)} title="Test-Modus">
        🛠{dev.speed > 1 ? ` x${dev.speed}` : ''}
      </button>
    );
  }

  const exportNow = async () => {
    const text = D.exportSave(game);
    setIo(text);
    try { await navigator.clipboard.writeText(text); say('Spielstand kopiert'); } catch { say('Text unten markieren und kopieren'); }
  };
  const importNow = () => {
    const s = D.importSave(io.trim());
    if (!s) return say('Ungültiger Spielstand');
    apply(() => s);
    say('Spielstand geladen');
  };

  return (
    <div className="dev-panel card">
      <div className="dev-head">
        <b>🛠 Test-Modus</b>
        <span className="muted">💰 {fmt(game.credits)}</span>
        <button className="btn btn-small btn-ghost" onClick={() => setOpen(false)}>✕</button>
      </div>
      {msg && <div className="dev-msg">{msg}</div>}

      <section>
        <h4>Credits</h4>
        <div className="dev-row">
          {btn('+1.000', () => apply((g) => D.addCredits(g, 1e3)))}
          {btn('+1 Mio', () => apply((g) => D.addCredits(g, 1e6)))}
          {btn('+1 Mrd', () => apply((g) => D.addCredits(g, 1e9)))}
          {btn('Auf 0', () => apply((g) => ({ ...g, credits: 0 })))}
        </div>
        <label className="dev-check">
          <input type="checkbox" checked={dev.infinite} onChange={(e) => setDev({ ...dev, infinite: e.target.checked })} />
          Unendlich Credits
        </label>
      </section>

      <section>
        <h4>Spielgeschwindigkeit</h4>
        <div className="dev-row">
          {D.SPEEDS.map((s) => btn(`x${s}`, () => setDev({ ...dev, speed: s }), dev.speed === s ? 'btn-primary' : ''))}
        </div>
      </section>

      <section>
        <h4>Ort und Fortschritt</h4>
        <div className="dev-row">
          <select value={planet} onChange={(e) => { setPlanet(e.target.value); setRegion(WORLD.find((x) => x.id === e.target.value).regions[0].id); }}>
            {WORLD.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
          <select value={region} onChange={(e) => setRegion(e.target.value)}>
            {p.regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <select value={zone} onChange={(e) => setZone(Number(e.target.value))}>
            {Array.from({ length: ZONES_PER_REGION }, (_, i) => i + 1).map((i) => <option key={i} value={i}>Zone {i}</option>)}
          </select>
          {btn('Hinspringen', () => { apply((g) => D.jumpTo(g, planet, region, zone)); say('Gesprungen, alles davor erobert'); }, 'btn-primary')}
        </div>
        <div className="dev-row">
          {btn('Alles freischalten', () => { apply(D.unlockAll); say('Alle Gebiete und Fahrzeuge frei'); })}
          {btn('Boss jetzt', () => apply(D.spawnBoss))}
          {btn('Gegner auf 1 HP', () => apply(D.weakenEnemy))}
          {btn('Team heilen', () => apply(D.healTeam))}
        </div>
      </section>

      <section>
        <h4>Crew und Fahrzeuge</h4>
        <div className="dev-row">
          {btn('Alle +10 Level', () => apply((g) => D.levelAll(g, 10)))}
          {btn('Alle +100 Level', () => apply((g) => D.levelAll(g, 100)))}
          {btn('+10 Kaderplätze', () => apply((g) => D.addRosterSlots(g, 10)))}
          {btn('Alle Fahrzeuge', () => apply((g) => D.grantVehicles(g, 1)))}
          {btn('Fahrzeug-Ankunft zeigen', () => { window.dispatchEvent(new Event('nv-veh-arrival')); say('Ankunft: Szene ansehen'); })}
          {btn('Fahrzeuge max.', () => apply((g) => D.grantVehicles(g, 99)))}
          {btn('+20 Forschungsdaten', () => apply((g) => D.addResearchData(g, 20)))}
          {btn('Forschung fertig', () => apply(D.finishResearch))}
          {btn('Relikt finden', () => apply((g) => D.findRelic(g)))}
          {btn('Alle Relikte', () => apply((g) => D.grantRelics(g, 1)))}
          {btn('Relikte max.', () => apply((g) => D.grantRelics(g, 3)))}
          {btn('Missionen fertig', () => apply(D.finishMissions))}
          {btn('Überfall auf Basis', () => { apply(D.raidNow); say('Überfall aufgelöst (Basis-Protokoll im Crew-Tab)'); })}
        </div>
      </section>

      <section>
        <h4>Markt</h4>
        <div className="dev-row">
          {btn('Gratis neu würfeln', () => apply((g) => D.freeReroll(g)))}
          {btn('Nur Epische', () => apply(D.epicMarket))}
          {btn('Limits zurücksetzen', () => apply(D.resetMarketLimits))}
        </div>
      </section>

      <section>
        <h4>Galaxiekrieg und Prestige</h4>
        <div className="dev-row">
          {btn('Krieg freischalten', () => { apply(D.warUnlock); say('Krieg offen (Tab Krieg)'); })}
          {btn('+10 ⭐', () => apply((g) => D.addSkillPoints(g, 10)))}
          {btn('+100 ⭐', () => apply((g) => D.addSkillPoints(g, 100)))}
          {btn('Operation fertig', () => apply(D.finishOperation))}
          {btn('KI greift an', () => apply(D.aiAttackNow))}
          {btn('Glutwelt erobern', () => apply((g) => D.claimPlanet(g, 'h1')))}
          {btn('Vesta Prime erobern', () => apply((g) => D.claimPlanet(g, 'w1')))}
          {btn('Sprungpunkte öffnen', () => apply(D.openAllJumps))}
          {btn('Haltezeit +24 Std', () => apply((g) => D.addHoldTime(g, 24 * 3600)))}
        </div>
      </section>

      <section>
        <h4>Saison und Invasion</h4>
        <div className="muted">Saison {S.getSeason(game).id} ({S.cfg(game).eventName}): {S.phaseAt(game).label}, Beitrag {S.getSeason(game).points}, Galaxie {S.getSeason(game).galaxyTier}</div>
        <div className="dev-row">
          {btn('Phase springen', () => { apply((g) => S.devNextPhase(g)); say('Nächste Saisonphase'); }, 'btn-primary')}
          {btn('+1 Tag', () => { apply((g) => S.devSkipDay(g)); say('Einen Tag vorgespult'); })}
          {btn('Ereignis-Art wechseln', () => { apply((g) => S.devCycleKind(g)); say('Ereignis-Art gewechselt'); })}
          {btn('Invasion jetzt auslösen', () => { if (window.confirm('Invasion jetzt? Crew, Fahrzeuge und Kampagne gehen verloren (Tipp: vorher Spielstand exportieren).')) { apply((g) => S.devPurgeNow(g)); say('Die Invasion ist durch'); } }, 'btn-danger')}
        </div>
        <div className="muted">Galaxie: {activeEdgeAt(game.account?.galaxy).length} Randsysteme, Spielerzahl-Quelle {getPlayerCount()} (Ziel {edgeCountFor(getPlayerCount())}). Wächst am Saisonwechsel, schrumpft nur im Sternbruch.</div>
        <div className="dev-row">
          {btn('Spieler −1', () => { setPlayerCountSource(Math.max(1, getPlayerCount() - 1)); apply((g) => g); say(`Spielerzahl ${getPlayerCount()}`); })}
          {btn('Spieler +1', () => { setPlayerCountSource(getPlayerCount() + 1); apply((g) => g); say(`Spielerzahl ${getPlayerCount()}`); })}
        </div>
        <div className="dev-row">
          {btn('+100 Beitrag', () => apply((g) => S.devAddPoints(g, 100)))}
          {btn('+500 Beitrag', () => apply((g) => S.devAddPoints(g, 500)))}
          {btn('Galaxie: Gehalten', () => apply((g) => S.devSetGalaxyTier(g, 1)))}
          {btn('Galaxie: Triumph', () => apply((g) => S.devSetGalaxyTier(g, 2)))}
          {btn('Beitrag/Galaxie 0', () => apply((g) => S.devSetGalaxyTier(S.devAddPoints(g, -1e9), 0)))}
        </div>
      </section>

      <section>
        <h4>Offline-Zeit simulieren</h4>
        <div className="dev-row">
          {[[600, '10 Min'], [3600, '1 Std'], [4 * 3600, '4 Std'], [8 * 3600, '8 Std']].map(([s, l]) => btn(l, () => onOffline(s)))}
        </div>
      </section>

      <section>
        <h4>Spielstand</h4>
        <div className="dev-row">
          {btn('Exportieren', exportNow)}
          {btn('Importieren', importNow)}
          {btn('Neu starten', () => { if (window.confirm('Spielstand wirklich löschen?')) onReset(); }, 'btn-danger')}
        </div>
        <textarea className="dev-io" value={io} onChange={(e) => setIo(e.target.value)} placeholder="Spielstand-Text hier einfügen" rows={3} />
      </section>

      <div className="dev-row">
        {btn('Test-Modus ausschalten', onDisable, 'btn-ghost')}
      </div>
    </div>
  );
}
