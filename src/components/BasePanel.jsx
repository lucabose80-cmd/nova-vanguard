import { TipChips } from './Tips.jsx';
import { useState } from 'react';
import * as B from '../game/base.js';
import { VEHICLES } from '../game/data.js';
import Sheet from './Sheet.jsx';
import { fmt, fmtDuration } from './format.js';

const pct = (x) => `${Math.round(x * 100)} %`;

/** Chip in der Crew-Leiste: Basisstufe, Missionen unterwegs, Hinweis wenn etwas zurück ist. */
export function BaseChip({ game, onClick }) {
  const s = B.baseSummary(game);
  return (
    <button className="btn chip" onClick={onClick} aria-label={`Basis: ${s.tier.name}`} title={`${s.tier.name}: Missionen und Verteidigung`}>
      {s.tier.icon}
      <b>{s.running}/{s.slots}</b>
      {s.ready > 0 && <b className="dot-alert">!</b>}
    </button>
  );
}

/** Was eine Mission bringt, kurz (Icon + Zahl). */
function rewardLabel(e) {
  const fx = e.effect ?? {};
  if (fx.breach) return `💣 −${pct(fx.breach)} Boss`;
  if (fx.recruit !== undefined) return '🆘 Rekrut';
  if (fx.shield) return '🎯 Schutz';
  if (fx.fort) return `🏗️ Überfall −${pct(fx.fort)}`;
  if (fx.levels) return `⭐ +${fx.levels} Stufe`;
  if (fx.discount) return `🧨 Upgrade −${pct(fx.discount)}`;
  if (fx.hires) return `🎯 +${fx.hires} Anwerbungen`;
  if (fx.speed) return `📡 −${fx.speed} Std.`;
  if (fx.retreat) return '☄️ Rückzug gedeckt';
  if (fx.rerolls) return `🔄 +${fx.rerolls} Wechsel`;
  return `💰 ${fmt(e.reward ?? 0)}`;
}

/** Basis-Sheet: Stufe, Verteidigung, laufende Missionen, neue Mission. */
export default function BaseSheet({ game, actions, onClose, part = 'all' }) {
  const showGuard = part !== 'missions';
  const showMissions = part !== 'guard';
  const sum = B.baseSummary(game);
  const tier = sum.tier;
  const hint = B.nextTierHint(game);
  const raid = B.raidClash(game);
  const status = B.expStatus(game);
  const base = B.getBase(game);
  const [type, setType] = useState('recon');
  const m = B.MISSIONS[type];
  const [crewPick, setCrewPick] = useState(null);
  const [hours, setHours] = useState(null);
  const h = m.hours.includes(hours) ? hours : m.hours[Math.min(1, m.hours.length - 1)];
  const free = game.roster.filter((c) => B.atBase(game, c.id)).sort((a, b) => b.level - a.level);
  const guards = B.guardIds(game);
  const defIds = B.defenders(game).map((c) => c.id);
  const crew = (crewPick ?? B.suggestCrew(game, type)).filter((id) => free.some((c) => c.id === id)).slice(0, m.crew[1]);
  const block = B.missionBlock(game, type, crew);
  const reward = crew.length ? B.missionReward(game, type, crew, h) : null;
  // Abwehrchance, wenn diese Crew losfährt (Trade-off sichtbar machen)
  const after = sum.raids && crew.length ? B.raidClash({ ...game, expeditions: [...B.expList(game), { type, charId: crew[0], crew, start: 0, hours: 1e9, reward: 0 }] }).chance : null;

  const pickType = (t) => { setType(t); setCrewPick(null); };
  const toggle = (id) => {
    const cur = crew.includes(id) ? crew.filter((x) => x !== id) : [...crew, id].slice(-m.crew[1]);
    setCrewPick(cur);
  };
  const send = () => { actions.sendMission(type, crew, h); setCrewPick(null); };

  return (
    <Sheet title={part === 'missions' ? `${tier.icon} Kommando: Missionen` : part === 'guard' ? `🛡️ Wache: ${B.baseName(game)}` : `${tier.icon} ${B.baseName(game)}`} onClose={onClose}>
      <div className="base-sheet">
        {showGuard && <>
        <p className="base-help">🛡️ Wache: Figuren, die weder im Trupp noch unterwegs sind, verteidigen die Basis bei Überfällen. Mehr Verteidiger = höhere Abwehrchance. 📌 teilt jemanden fest ein.</p>
        <p className="muted base-desc">{tier.desc}{hint ? ` Nächste Stufe: ${hint}.` : ''}</p>

        <TipChips className="base-def" items={[
          { id: 'def', icon: '🛡️', label: `${sum.defenders}/${tier.defenders}`, tip: 'Verteidiger: freie Figuren, die nicht im Trupp, in einer Garnison oder auf Mission sind. Mehr Verteidiger = höhere Abwehrchance.' },
          { id: 'app', icon: '🏃', label: `${tier.approach} s`, tip: `Anlauf: ${tier.approach} Sekunden schießen deine Verteidiger, bevor Angreifer heran sind.` },
          sum.raids ? (sum.shield > 0
            ? { id: 'raid', icon: '🎯', label: `Schutz ${fmtDuration(sum.shield)}`, tip: 'Schutz: Solange er läuft, gibt es keine Überfälle auf die Basis.' }
            : { id: 'raid', icon: '⚔️', label: `${pct(raid.chance)} · ⏱️ ${fmtDuration(sum.nextRaid)}`, tip: 'Abwehrchance gegen den nächsten Überfall und Zeit bis zu seinem Beginn.' })
            : { id: 'raid', icon: '🕊️', label: 'Ruhig', tip: 'Noch keine Überfälle auf die Basis.' },
          sum.retreat > 0 && { id: 'ret', icon: '☄️', label: 'bereit', tip: 'Die nächste Niederlage kostet keine Rückzugszeit.' },
          sum.fort > 0 && { id: 'fort', icon: '🏗️', label: `−${pct(sum.fort)}`, tip: 'Der nächste Überfall trifft eine schwächere Angreifertruppe.' },
          sum.discount > 0 && { id: 'disc', icon: '🧨', label: `−${pct(sum.discount)}`, tip: 'Das nächste Fahrzeug-Upgrade ist günstiger.' },
          sum.breach > 0 && { id: 'br', icon: '💣', label: `−${pct(sum.breach)}`, tip: 'Der nächste Gebietsboss startet mit weniger Leben.' },
        ]} />

        <div className="base-guard">
          <b>🛡️ Wache</b> <small className="muted">{sum.raids ? 'Tippen = fest einteilen, freie Plätze füllt die Basis selbst' : 'Noch keine Überfälle, aber die Wache steht schon. Tippen = fest einteilen'}</small>
          <div className="base-crew">
            {free.length === 0 && <span className="muted">Niemand frei: alle im Trupp oder auf Mission</span>}
            {free.slice(0, 12).map((c) => {
              const pinned = guards.includes(c.id);
              const on = defIds.includes(c.id);
              return (
                <button key={c.id} className={`chip ${pinned ? 'on' : on ? 'guard-auto' : ''}`} onClick={() => actions.toggleGuard(c.id)} title={pinned ? 'Fest eingeteilt' : on ? 'Hält automatisch Wache' : 'In Reserve'}>
                  {pinned ? '📌' : on ? '🛡️' : '💤'} {c.name} <small>Lv {c.level}</small>
                </button>
              );
            })}
          </div>
        </div>

        </>}

        {showMissions && status.length > 0 && (
          <div className="base-list">
            {status.map((e) => {
              const mm = B.MISSIONS[e.type] ?? B.MISSIONS.recon;
              const names = B.crewOf(e).map((id) => game.roster.find((c) => c.id === id)?.name ?? '?').join(', ');
              return (
                <div key={e.index} className="exp-row">
                  <span>{mm.icon} {e.vehicle ? VEHICLES[e.vehicle].icon : ''} <small>{names}</small></span>
                  <span className="muted">{e.ready ? 'zurück' : fmtDuration(e.left)}</span>
                  <button className="btn" disabled={!e.ready} onClick={() => actions.claimExpedition(e.index)}>{rewardLabel(e)}</button>
                </div>
              );
            })}
          </div>
        )}

        {showMissions && <p className="base-help">🧭 Missionen: Schicke freie Figuren für einige Stunden los und hol danach die Belohnung ab. Wer unterwegs ist, fehlt in der Wache. Mit Fahrzeug gibt es bessere Missionen.</p>}

        {showMissions && <div className="base-new">
          <div className="seg base-types" role="group" aria-label="Missionsart">
            {B.MISSION_IDS.map((t) => {
              const mt = B.MISSIONS[t];
              const owned = !mt.vehicle || game.vehicles?.owned?.[mt.vehicle];
              return (
                <button key={t} className={t === type ? 'on' : ''} onClick={() => pickType(t)} disabled={!owned} title={mt.name}>
                  {mt.icon}{mt.vehicle ? VEHICLES[mt.vehicle].icon : '🥾'}
                </button>
              );
            })}
          </div>
          <p className="base-desc"><b>{m.name}</b> · {m.desc}</p>
          <div className="base-crew">
            {free.length === 0 && <span className="muted">Keine freie Figur in der Basis</span>}
            {free.slice(0, 10).map((c) => (
              <button key={c.id} className={`chip ${crew.includes(c.id) ? 'on' : ''}`} onClick={() => toggle(c.id)}>
                {guards.includes(c.id) ? '📌 ' : ''}{c.name} <small>Lv {c.level}</small>
              </button>
            ))}
          </div>
          <div className="exp-row">
            {m.hours.length > 1 ? (
              <div className="seg" role="group" aria-label="Dauer">
                {m.hours.map((x) => <button key={x} className={x === h ? 'on' : ''} onClick={() => setHours(x)}>{x} Std.</button>)}
              </div>
            ) : <span className="muted">{fmtDuration(B.missionHours(game, type, h) * 3600)}</span>}
            {reward && <span>{rewardLabel({ effect: reward, reward: reward.credits })}</span>}
            {after !== null && <span className="muted" title="Abwehrchance der Basis, solange diese Crew unterwegs ist">🛡️ → {pct(after)}</span>}
            <button className="btn btn-primary" disabled={!!block} onClick={send}>{block ?? 'Losschicken'}</button>
          </div>
        </div>}

        {showGuard && (base.log ?? []).length > 0 && (
          <ul className="base-log muted">{base.log.map((t, i) => <li key={i}>{t}</li>)}</ul>
        )}
      </div>
    </Sheet>
  );
}
