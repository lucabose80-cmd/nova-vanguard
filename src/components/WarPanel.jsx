import { useState } from 'react';
import * as W from '../game/war.js';
import { CLASSES, RARITIES, WORLD } from '../game/data.js';
import { PLAYER, FACTIONS, SECTOR, WAR, COMMAND_TREE } from '../game/warData.js';
import { fmt, fmtDuration } from './format.js';

const ownerName = (o) => (o === PLAYER ? 'Du' : FACTIONS[o]?.name ?? 'Unbekannt');
const ownerColor = (o) => (o === PLAYER ? 'var(--accent)' : FACTIONS[o]?.color ?? '#888');
const pct = (x) => `${Math.round(x * 100)} %`;

/** Galaxiekrieg: Sektorkarte, Operationen, Garnisonen, Aufgeben und Kommando-Baum. */
export default function WarPanel({ game, actions }) {
  const [view, setView] = useState('sector');
  const [selected, setSelected] = useState(SECTOR.planets[0].id);
  const war = W.getWar(game);
  const cmd = W.getCommand(game);

  if (!W.warUnlocked(game)) {
    const p = WORLD[0];
    const done = p.regions.filter((r) => game.zones[`${p.id}-${r.id}-z20`]?.cleared).length;
    return (
      <div className="card war">
        <h3>⚔️ Galaxiekrieg</h3>
        <p className="muted">🔒 Erobere ganz {p.name}, dann kannst du mit deinem Trupp in den {SECTOR.name} aufbrechen. Bisher {done} von {p.regions.length} Gebieten.</p>
        <p className="muted">Dort kämpfst du gegen KI-Fraktionen (später gegen echte Spieler) um Planeten. Komplett eroberte Planeten geben dauerhafte Boni, bis man sie dir abnimmt.</p>
      </div>
    );
  }

  if (!war.joined) {
    return (
      <div className="card war">
        <h3>⚔️ Galaxiekrieg</h3>
        <p>Kepler-7 gehört dir. Im {SECTOR.name} kämpfen Fraktionen um {SECTOR.planets.length} Planeten.</p>
        <ul className="war-howto muted">
          <li>Erobere Gebiete mit Operationen deines Einsatzteams.</li>
          <li>Ganz eroberte Planeten geben Boni. Verlorene Gebiete schwächen sie.</li>
          <li>Stelle Garnisonen aus deinem Kader ab, sonst holen sich die Fraktionen alles zurück.</li>
          <li>Prestige: Gib Planeten auf oder schicke Veteranen in den Ruhestand. Dafür gibt es Skillpunkte für den Kommando-Baum.</li>
        </ul>
        <button className="btn btn-primary" onClick={actions.joinWar}>🚀 In den Krieg ziehen</button>
      </div>
    );
  }

  const held = W.heldPlanets(game);
  const limit = W.commandLimit(game);
  const over = W.overextension(game);
  const power = W.teamPower(game);

  return (
    <div className="war">
      <div className="card war-head">
        <div className="war-stats">
          <span title="Kampfkraft deines Einsatzteams">💪 {fmt(power)}</span>
          <span title="Planeten mit eigenen Gebieten / Kommandolimit" className={over ? 'danger' : ''}>🪐 {held.length}/{limit}</span>
          <span title="Skillpunkte">⭐ {cmd.points}</span>
          <span title="KI-Angriffe auf dich heute">⚠️ {war.window.count}/{WAR.aiDailyCap}</span>
        </div>
        {over > 0 && <div className="war-warn">Überdehnt: Garnisonen −{pct(Math.min(1 - WAR.overextendFloor, WAR.overextendPenalty * over))}, Fraktionen greifen härter an. Gib einen Planeten auf oder skille Logistik.</div>}
        {war.op && <OpStatus war={war} onCancel={actions.cancelOperation} />}
        <div className="row war-switch">
          <button className={`btn btn-small ${view === 'sector' ? 'btn-primary' : ''}`} onClick={() => setView('sector')}>🗺️ Sektor</button>
          <button className={`btn btn-small ${view === 'command' ? 'btn-primary' : ''}`} onClick={() => setView('command')}>⭐ Kommando</button>
          <button className={`btn btn-small ${view === 'log' ? 'btn-primary' : ''}`} onClick={() => setView('log')}>📜 Meldungen</button>
        </div>
      </div>

      {view === 'sector' && (
        <>
          <SectorMap war={war} selected={selected} onSelect={setSelected} />
          <PlanetCard game={game} pid={selected} actions={actions} power={power} />
          <BonusSummary game={game} />
        </>
      )}
      {view === 'command' && <CommandView game={game} actions={actions} />}
      {view === 'log' && (
        <div className="card">
          <h3>📜 Frontmeldungen</h3>
          <ul className="war-log">{war.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </div>
      )}
    </div>
  );
}

function OpStatus({ war, onCancel }) {
  const p = W.planetDef(war.op.planet);
  const done = 1 - war.op.left / war.op.total;
  return (
    <div className="war-op">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span>🚀 {p.regions[war.op.idx]} ({p.name})</span>
        <span className="muted">{fmtDuration(Math.max(0, war.op.left))}</span>
      </div>
      <div className="bar bar-wave"><div className="bar-fill" style={{ width: pct(done), background: 'var(--accent)' }} /></div>
      <button className="btn btn-small btn-ghost" onClick={onCancel}>Abbrechen</button>
    </div>
  );
}

function SectorMap({ war, selected, onSelect }) {
  return (
    <div className="card sector-map">
      <div className="sector-title muted">{SECTOR.name}</div>
      <div className="sector-field">
        <span className="sector-home" style={{ left: '9%', top: '84%' }} title="Kepler-7 (Heimat, nie angreifbar)">🪐<small>Kepler-7</small></span>
        {SECTOR.planets.map((p) => {
          const sp = war.sector[p.id];
          const mine = W.playerRegions(war, p.id);
          return (
            <button
              key={p.id}
              className={`sector-planet ${selected === p.id ? 'sel' : ''} ${sp.claimed ? 'claimed' : ''}`}
              style={{ left: `${p.pos.x}%`, top: `${p.pos.y}%` }}
              onClick={() => onSelect(p.id)}
            >
              <span className="sp-icon">{p.icon}</span>
              <span className="sp-dots">
                {sp.owners.map((o, i) => <i key={i} style={{ background: ownerColor(o) }} />)}
              </span>
              <small>{p.name}{mine > 0 && !sp.claimed ? ` ${mine}/3` : ''}{sp.claimed ? ' 👑' : ''}</small>
            </button>
          );
        })}
      </div>
      <div className="sector-legend muted">
        <span><i style={{ background: ownerColor(PLAYER) }} /> Du</span>
        {Object.entries(FACTIONS).map(([id, f]) => <span key={id}><i style={{ background: f.color }} /> {f.name}</span>)}
      </div>
    </div>
  );
}

function PlanetCard({ game, pid, actions, power }) {
  const [confirm, setConfirm] = useState(false);
  const war = W.getWar(game);
  const p = W.planetDef(pid);
  const sp = war.sector[pid];
  const mine = W.playerRegions(war, pid);
  const garrison = W.garrisonOf(game, pid);
  const pts = W.abandonPoints(game, pid);

  return (
    <div className="card planet-card">
      <h3>{p.icon} {p.name} <span className="muted">Stufe {p.tier}</span></h3>
      <div className="muted">Bonus bei voller Eroberung: <b>{W.formatBonus(p.bonus)}</b>{sp.fort > 0 && ` · Befestigt +${pct(sp.fort)}`}</div>
      {sp.shield > 0 && <div className="muted">🛡️ Schutz nach Eroberung noch {fmtDuration(sp.shield)}</div>}
      {sp.cooldown > 0 && <div className="muted">⏳ Aufgegeben, angreifbar in {fmtDuration(sp.cooldown)}</div>}
      <ul className="war-regions">
        {p.regions.map((name, idx) => {
          const owner = sp.owners[idx];
          const def = W.defensePower(game, pid, idx);
          const chance = W.winChance(power, def);
          return (
            <li key={idx}>
              <span className="wr-dot" style={{ background: ownerColor(owner) }} />
              <div className="wr-info">
                <b>{name}</b>
                <div className="muted">{ownerName(owner)} · {owner === PLAYER && def <= 0 ? '⚠️ ohne Garnison' : `Abwehr ${fmt(def)}`}</div>
              </div>
              {owner !== PLAYER && (
                <button className="btn btn-small btn-primary" disabled={!W.canAttack(game, pid, idx)} onClick={() => actions.startOperation(pid, idx)}>
                  Angreifen <small>{pct(chance)}</small>
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="muted">Operation dauert {fmtDuration(W.opDuration(game, pid))} · Beute 💰 {fmt(W.captureLoot(pid))} pro Gebiet</div>

      {mine > 0 && (
        <div className="garrison">
          <h4>🏰 Garnison <span className="muted">{garrison.length}/{WAR.garrisonSize} · Stärke {fmt(W.playerGarrisonPower(game, pid))}</span></h4>
          <p className="muted">Wer hier steht, kämpft nicht im Einsatzteam. Ohne Garnison holen sich die Fraktionen deine Gebiete zurück.</p>
          <div className="garrison-chips">
            {game.roster.filter((c) => !game.team.includes(c.id)).map((c) => {
              const here = garrison.includes(c.id);
              const elsewhere = !here && W.isGarrisoned(game, c.id);
              return (
                <button key={c.id} className={`chip ${here ? 'on' : ''}`} disabled={elsewhere || (!here && garrison.length >= WAR.garrisonSize)} onClick={() => actions.toggleGarrison(pid, c.id)}>
                  {CLASSES[c.classId]?.icon} {c.name} <small>Lv. {c.level}</small>
                </button>
              );
            })}
            {game.roster.length === game.team.length && <span className="muted">Alle Kader sind im Einsatzteam. Wirb mehr an oder nimm jemanden aus dem Team.</span>}
          </div>
        </div>
      )}

      {sp.claimed && (
        <div className="abandon">
          {!confirm ? (
            <button className="btn btn-small btn-danger" onClick={() => setConfirm(true)}>🏳️ Planet aufgeben: +{pts} ⭐</button>
          ) : (
            <div className="row">
              <span className="muted">Bonus geht verloren, eine Fraktion übernimmt befestigt.</span>
              <button className="btn btn-small btn-danger" onClick={() => { actions.abandonPlanet(pid); setConfirm(false); }}>Aufgeben</button>
              <button className="btn btn-small btn-ghost" onClick={() => setConfirm(false)}>Nein</button>
            </div>
          )}
          <div className="muted">Mehr Punkte, je länger du ihn hältst (bis +{pct(WAR.holdBonusMax)} nach {WAR.holdBonusHours * WAR.holdBonusMax} Std.). Gehalten: {fmtDuration(sp.held)}</div>
        </div>
      )}
    </div>
  );
}

function BonusSummary({ game }) {
  const list = W.warBonusList(game);
  if (!list.length) return null;
  return (
    <div className="card">
      <h3>👑 Herrschaftsboni</h3>
      <ul className="war-bonus">
        {list.map((b) => (
          <li key={b.id}>
            {W.planetDef(b.id).name}: {W.formatBonus(b.bonus)} <span className="muted">({pct(b.factor)})</span>
          </li>
        ))}
      </ul>
      <div className="muted">Jeder weitere Planet zählt weniger ({pct(WAR.diminish)} des vorigen). Schaden und Leben aus Krieg und Kommando höchstens +{pct(WAR.combatCap)}.</div>
    </div>
  );
}

function CommandView({ game, actions }) {
  const [retiring, setRetiring] = useState(null);
  const cmd = W.getCommand(game);
  const vets = game.roster.filter((c) => W.retirePoints(c) > 0);
  const mentors = Object.entries(cmd.mentors ?? {});

  return (
    <>
      <div className="card">
        <h3>⭐ Kommando-Baum <span className="muted">{cmd.points} Punkte · insgesamt {cmd.earned}</span></h3>
        <ul className="skill-list">
          {Object.entries(COMMAND_TREE).map(([id, n]) => {
            const lvl = W.skillLevel(game, id);
            const cost = W.skillCost(game, id);
            return (
              <li key={id}>
                <span className="skill-icon">{n.icon}</span>
                <div className="skill-info">
                  <b>{n.name}</b> <span className="lvl">{lvl}/{n.max}</span>
                  <div className="muted">{lvl > 0 ? n.desc(lvl * n.per) : n.desc(n.per)}{lvl > 0 && lvl < n.max && ` → ${n.desc((lvl + 1) * n.per)}`}</div>
                </div>
                <button className="btn btn-small" disabled={cost === Infinity || cmd.points < cost} onClick={() => actions.buySkill(id)}>
                  {cost === Infinity ? 'Max' : `⭐ ${cost}`}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="card">
        <h3>🎖️ Ruhestand</h3>
        <p className="muted">Veteranen ab Level {WAR.retireMinLevel} verlassen den Kader für Skillpunkte und bilden danach ihre Klasse aus: +{pct(WAR.mentorBonus)} Schaden und Leben pro Ausbilder (höchstens {WAR.mentorMax}).</p>
        {vets.length === 0 && <p className="muted">Noch kein Veteran mit Level {WAR.retireMinLevel}.</p>}
        <ul className="skill-list">
          {vets.map((c) => {
            const ok = W.canRetire(game, c.id);
            return (
              <li key={c.id}>
                <span className="skill-icon">{CLASSES[c.classId]?.icon}</span>
                <div className="skill-info">
                  <b>{c.name}</b> <span className="lvl">Lv. {c.level}</span>
                  <div className="muted">{RARITIES[c.rarity]?.name} · {ok ? `+${W.retirePoints(c)} ⭐` : 'erst aus Team/Garnison nehmen'}</div>
                </div>
                {retiring === c.id ? (
                  <>
                    <button className="btn btn-small btn-danger" onClick={() => { actions.retireVeteran(c.id); setRetiring(null); }}>Sicher?</button>
                    <button className="btn btn-small btn-ghost" onClick={() => setRetiring(null)}>✕</button>
                  </>
                ) : (
                  <button className="btn btn-small" disabled={!ok} onClick={() => setRetiring(c.id)}>Ruhestand</button>
                )}
              </li>
            );
          })}
        </ul>
        {mentors.length > 0 && (
          <div className="muted">Ausbilder: {mentors.map(([cls, n]) => `${CLASSES[cls]?.icon} ${CLASSES[cls]?.name} ×${Math.min(n, WAR.mentorMax)}`).join(', ')}</div>
        )}
      </div>
    </>
  );
}
