import { useState } from 'react';
import { RESEARCH, RESEARCH_BRANCHES, RELICS, RELIC_RARITIES, RELIC_MAX, nodeInfo, dataFree, getRelics, relicLevel, relicsFound, researchLevel, metaSummary, BONUS_LABEL } from '../game/meta.js';
import { achievementList, achievementBonus, achievementAtk } from '../game/achievements.js';
import { fmt, fmtDuration } from './format.js';

const pct = (v) => `+${Math.round(v * 1000) / 10} %`;

/** Knopf in der Crew-Leiste: Forschung, Relikte und Erfolge in einem Fenster. */
export function ArchiveChip({ game, onClick }) {
  const r = game.research;
  const free = dataFree(game);
  const alert = getRelics(game).unseen > 0 || (!r?.active && free >= 2);
  return (
    <button className="btn chip" onClick={onClick} aria-label="Forschung und Relikte">
      🔬 {alert ? <b className="dot-alert">!</b> : <b>{r?.active ? '⏳' : relicsFound(game)}</b>}
    </button>
  );
}

function Research({ game, actions }) {
  const free = dataFree(game);
  const now = Date.now();
  return (
    <div className="archive-block">
      <p className="muted">🧬 Daten: <b>{free}</b> frei · neue Daten durch Erfolge, Bosse, Aufträge. Ein Projekt gleichzeitig, läuft auch offline. Bleibt nach der Invasion.</p>
      {Object.entries(RESEARCH_BRANCHES).map(([bid, label]) => (
        <div key={bid}>
          <h4>{label}</h4>
          {RESEARCH.filter((n) => n.branch === bid).map((n) => {
            const i = nodeInfo(game, n, now);
            return (
              <div key={n.id} className={`daily-row ${i.maxed ? 'done' : ''}`}>
                <span>{n.icon} {n.name} <small className="muted">{n.stat === 'relicLuck' ? `+${Math.round(n.per * 100)} %` : `+${Math.round(n.per * 100)} %`} {n.desc}</small></span>
                <span className="muted">{i.level}/{n.max}</span>
                {i.running ? <span className="muted">⏳ {fmtDuration(i.left)}</span>
                  : i.maxed ? <span>✓</span>
                  : <button className="btn" disabled={!i.canStart} onClick={() => actions.startResearch(n.id)}>🧬 {i.cost} · {fmtDuration(i.seconds)}</button>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Relics({ game }) {
  const rel = getRelics(game);
  const total = RELICS.length;
  return (
    <div className="archive-block">
      <p className="muted">🏺 {relicsFound(game)}/{total} gefunden · Bosse lassen Relikte fallen. Doppelfunde steigern die Stufe (max. {RELIC_MAX}), weitere geben Daten.</p>
      <div className="tiles">
        {RELICS.map((r) => {
          const lv = relicLevel(game, r.id);
          const rar = RELIC_RARITIES[r.rarity];
          return (
            <div key={r.id} className={`tile ${lv ? '' : 'locked'}`} style={{ borderColor: lv ? rar.color : undefined }} title={lv ? r.story : 'Noch nicht gefunden'}>
              <span style={{ fontSize: '1.6rem' }}>{lv ? r.icon : '❔'}</span>
              <b>{lv ? r.name : '???'}</b>
              <small className="muted">{lv ? `${pct(r.per * lv)} ${BONUS_LABEL[r.stat]} · ${'★'.repeat(lv)}` : rar.label}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Achievements({ game }) {
  const ach = achievementList(game);
  const done = ach.filter((a) => a.done).length;
  const next = ach.filter((a) => !a.done && !ach.some((b) => b.stat === a.stat && !b.done && b.goal < a.goal));
  return (
    <div className="archive-block">
      <p className="muted">🏆 {done}/{ach.length} · {pct(achievementBonus(game))} Credits, {pct(achievementAtk(game))} Schaden, 🧬 2 Daten je Erfolg</p>
      {next.map((a) => (
        <div key={a.id} className="daily-row locked">
          <span>{a.icon} {a.label}</span>
          <span className="muted">{fmt(a.value)}/{fmt(a.goal)}</span>
        </div>
      ))}
    </div>
  );
}

export default function ArchivePanel({ game, actions }) {
  const [tab, setTab] = useState('research');
  const sum = Object.entries(metaSummary(game)).map(([k, v]) => `${pct(v)} ${BONUS_LABEL[k] ?? k}`).join(' · ');
  const levels = RESEARCH.reduce((s, n) => s + researchLevel(game, n.id), 0);
  return (
    <div className="archive">
      <div className="seg" role="tablist" style={{ marginLeft: 0, marginBottom: 8 }}>
        <button className={tab === 'research' ? 'on' : ''} onClick={() => setTab('research')}>🔬 Forschung</button>
        <button className={tab === 'relics' ? 'on' : ''} onClick={() => setTab('relics')}>🏺 Relikte</button>
        <button className={tab === 'ach' ? 'on' : ''} onClick={() => setTab('ach')}>🏆 Erfolge</button>
      </div>
      {sum && <p className="muted" style={{ fontSize: '0.75rem' }}>Dauerboni (Forschung/Relikte, Stufen {levels}): {sum}</p>}
      {tab === 'research' && <Research game={game} actions={actions} />}
      {tab === 'relics' && <Relics game={game} />}
      {tab === 'ach' && <Achievements game={game} />}
    </div>
  );
}
