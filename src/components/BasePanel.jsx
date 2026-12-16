import { useState } from 'react';
import * as B from '../game/base.js';
import { VEHICLES, CLASSES, SUBCLASSES, TRAITS } from '../game/data.js';
import Portrait from '../pixel/Portrait.jsx';
import Sheet from './Sheet.jsx';
import { fmt, fmtDuration } from './format.js';
import { HubGrid, HubTile, Pill, PillRow, List, ListRow } from './ui.jsx';
import HelpButton from './LagerHelp.jsx';
import '../ui-lager.css';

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

/** Figuren-Kachel für Wache und Mission: Porträt, Klasse, Stufe, Eigenschaften als Symbole. */
function FigureTile({ c, badge, tone, onClick }) {
  const cls = SUBCLASSES[c.subclassId]?.name ?? CLASSES[c.classId]?.name ?? '';
  const traits = (c.traits ?? []).map((t) => TRAITS[t]?.icon).filter(Boolean).join('');
  return (
    <HubTile icon={<span className="fig-portrait"><Portrait c={c} />{badge && <i className="fig-badge">{badge}</i>}</span>}
      title={c.name.split(' ')[0]} sub={<>{cls}<br />Lv {c.level}</>} tone={tone} onClick={onClick}
      aria-label={`${c.name}, ${cls}, Stufe ${c.level}`}>
      {traits && <span className="fig-traits" title={(c.traits ?? []).map((t) => TRAITS[t]?.name).join(', ')}>{traits}</span>}
    </HubTile>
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
  const [logOpen, setLogOpen] = useState(false);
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
    <Sheet title={part === 'missions' ? '🎖️ Missionen' : part === 'guard' ? `🛡️ Wache: ${B.baseName(game)}` : `${tier.icon} ${B.baseName(game)}`} onClose={onClose}>
      <div className="base-sheet">
        {showGuard && <>
        <PillRow>
          <Pill icon="🛡️" title="Verteidiger">{sum.defenders}/{tier.defenders}</Pill>
          <Pill icon="🏃" title="Anlauf: so lange schießen deine Verteidiger, bevor Angreifer heran sind">{tier.approach} s</Pill>
          {sum.raids
            ? (sum.shield > 0 ? <Pill icon="🎯" tone="good">{fmtDuration(sum.shield)}</Pill> : <Pill icon="⚔️">{pct(raid.chance)} · {fmtDuration(sum.nextRaid)}</Pill>)
            : <Pill icon="🕊️" tone="off">Ruhig</Pill>}
          {sum.retreat > 0 && <Pill icon="☄️" tone="good" title="Die nächste Niederlage kostet keine Rückzugszeit">bereit</Pill>}
          {sum.fort > 0 && <Pill icon="🏗️" tone="good" title="Der nächste Überfall trifft eine schwächere Truppe">−{pct(sum.fort)}</Pill>}
          {sum.discount > 0 && <Pill icon="🧨" tone="good" title="Das nächste Fahrzeug-Upgrade ist günstiger">−{pct(sum.discount)}</Pill>}
          {sum.breach > 0 && <Pill icon="💣" tone="good" title="Der nächste Gebietsboss startet mit weniger Leben">−{pct(sum.breach)}</Pill>}
          <HelpButton title="Wache">
            <p>🛡️ Figuren, die weder im Trupp noch unterwegs sind, verteidigen die Basis bei Überfällen. Mehr Verteidiger = höhere Abwehrchance.</p>
            <p>📌 teilt jemanden fest ein, 🛡️ hält automatisch Wache, 💤 ist in Reserve. Freie Plätze füllt die Basis selbst.</p>
            <p>🏃 Anlauf: {tier.approach} Sekunden schießen deine Verteidiger, bevor Angreifer heran sind.</p>
            <p>{tier.desc}{hint ? ` Nächste Stufe: ${hint}.` : ''}</p>
          </HelpButton>
        </PillRow>

        {free.length === 0
          ? <p className="muted">Niemand frei: alle im Trupp oder auf Mission</p>
          : <HubGrid cols={3} className="crew-grid">
            {free.slice(0, 24).map((c) => {
              const pinned = guards.includes(c.id);
              const on = defIds.includes(c.id);
              return <FigureTile key={c.id} c={c} badge={pinned ? '📌' : on ? '🛡️' : '💤'} tone={pinned ? 'accent' : on ? 'good' : undefined} onClick={() => actions.toggleGuard(c.id)} />;
            })}
          </HubGrid>}

        {(base.log ?? []).length > 0 && <List><ListRow icon="📜" title="Letzte Überfälle" value={base.log.length} onClick={() => setLogOpen(true)} /></List>}
        {logOpen && <Sheet title="Letzte Überfälle" onClose={() => setLogOpen(false)}><List>{base.log.map((t, i) => <ListRow key={i} title={t} />)}</List></Sheet>}
        </>}

        {showMissions && <>
        {status.length > 0 && (
          <List title="Unterwegs">
            {status.map((e) => {
              const mm = B.MISSIONS[e.type] ?? B.MISSIONS.recon;
              const names = B.crewOf(e).map((id) => game.roster.find((c) => c.id === id)?.name ?? '?').join(', ');
              return (
                <ListRow key={e.index} icon={`${mm.icon}${e.vehicle ? VEHICLES[e.vehicle].icon : ''}`} title={names} sub={e.ready ? 'zurück' : fmtDuration(e.left)}
                  action={<button className="btn btn-small" disabled={!e.ready} onClick={() => actions.claimExpedition(e.index)}>{rewardLabel(e)}</button>} />
              );
            })}
          </List>
        )}

        <div className="mis-head">
          <b>Neue Mission</b>
          <HelpButton title="Missionen">
            <p>🧭 Schicke freie Figuren für einige Stunden los und hol danach die Belohnung ab. Wer unterwegs ist, fehlt in der Wache. Mit Fahrzeug gibt es bessere Missionen.</p>
            <p><b>{m.name}:</b> {m.desc}</p>
          </HelpButton>
        </div>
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
        <ListRow icon={m.icon} title={m.name} sub={`${m.crew[0] === m.crew[1] ? m.crew[0] : `${m.crew[0]}–${m.crew[1]}`} Figur${m.crew[1] > 1 ? 'en' : ''}${m.vehicle ? ` · ${VEHICLES[m.vehicle].name}` : ''}`} className="mis-pick" />
        {free.length === 0
          ? <p className="muted">Keine freie Figur in der Basis</p>
          : <HubGrid cols={3} className="crew-grid">
            {free.slice(0, 24).map((c) => (
              <FigureTile key={c.id} c={c} badge={crew.includes(c.id) ? '✔️' : guards.includes(c.id) ? '📌' : ''} tone={crew.includes(c.id) ? 'accent' : undefined} onClick={() => toggle(c.id)} />
            ))}
          </HubGrid>}
        <div className="mis-foot">
          {m.hours.length > 1 ? (
            <div className="seg" role="group" aria-label="Dauer">
              {m.hours.map((x) => <button key={x} className={x === h ? 'on' : ''} onClick={() => setHours(x)}>{x} Std.</button>)}
            </div>
          ) : <Pill icon="⏱️">{fmtDuration(B.missionHours(game, type, h) * 3600)}</Pill>}
          <PillRow>
            {reward && <Pill tone="good">{rewardLabel({ effect: reward, reward: reward.credits })}</Pill>}
            {after !== null && <Pill title="Abwehrchance der Basis, solange diese Crew unterwegs ist">🛡️ → {pct(after)}</Pill>}
          </PillRow>
          <button className="btn btn-primary mis-send" disabled={!!block} onClick={send}>{block ?? 'Losschicken'}</button>
        </div>
        </>}
      </div>
    </Sheet>
  );
}
