import { useEffect, useMemo, useState } from 'react';
import Sheet from './Sheet.jsx';
import SpaceBattleView from './SpaceBattleView.jsx';
import { FACTIONS, PLANET_BONUS } from '../game/warData.js';
import { EVENT_KINDS, eventTone, awayReport, chronicleOf, ageOf, groundTimeline, unseenEvents } from '../game/chronicle.js';
import { fmtDuration } from './format.js';

const bonusText = (b) => Object.entries(b ?? {}).map(([k, v]) => PLANET_BONUS[k]?.fmt(v) ?? k).join(', ');

/** Bodenkampf als kurzer Verlauf: Lebensbalken beider Seiten, aus Stärken und Seed (wiederholbar). */
export function GroundReplay({ replay }) {
  const steps = useMemo(() => groundTimeline(replay), [replay]);
  const [i, setI] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    setI(0);
    const t = setInterval(() => setI((x) => (x >= steps.length - 1 ? x : x + 1)), 650);
    return () => clearInterval(t);
  }, [steps, run]);
  const cur = steps[i];
  const done = i >= steps.length - 1;
  const foe = FACTIONS[replay.faction];
  return (
    <div className="ground-replay">
      <div className="gr-side"><span>🛡️ Garnison</span><div className="gr-bar"><i className="me" style={{ width: `${Math.round(cur.d * 100)}%` }} /></div><small>{replay.names?.length ? replay.names.join(', ') : 'keine Garnison'}</small></div>
      <div className="gr-side"><span>{foe?.icon ?? '⚔️'} {foe?.name ?? 'Angreifer'}</span><div className="gr-bar"><i className="foe" style={{ width: `${Math.round(cur.a * 100)}%` }} /></div><small>Siegchance der Garnison: {Math.round(replay.chance * 100)} %</small></div>
      <div className={`gr-result ${done ? (replay.attackerWon ? 'loss' : 'win') : ''}`}>{done ? (replay.attackerWon ? '💥 Garnison überrannt' : '🏆 Angriff abgewehrt') : `Runde ${i}/${steps.length - 1} …`}</div>
      <button className="btn btn-small" onClick={() => setRun((r) => r + 1)}>↻ Nochmal</button>
    </div>
  );
}

function Row({ game, e, onReplay }) {
  const k = EVENT_KINDS[e.kind];
  if (!k) return null;
  const tone = eventTone(e);
  return (
    <li className={`wr-ev ${tone}`}>
      <span className="wr-ic">{k.icon}</span>
      <span className="wr-tx"><b>{k.title}</b><br />{k.line(e)} <small className="muted">vor {fmtDuration(ageOf(game, e))}</small></span>
      {e.replay && <button className="btn btn-small" onClick={() => onReplay(e)}>▶ Replay</button>}
    </li>
  );
}

/**
 * Kriegsbericht: ungelesene Ereignisse (oder die ganze Chronik), Lage, Folgen, Bedrohungen, Replays.
 * Neue Kampfarten erscheinen automatisch, sobald sie in chronicle.js EVENT_KINDS stehen.
 */
export default function WarReport({ game, onClose, away = true }) {
  const [all, setAll] = useState(!away);
  const [replay, setReplay] = useState(null);
  const rep = useMemo(() => awayReport(game), [game]);
  const list = all ? chronicleOf(game) : unseenEvents(game);
  const title = away ? '📜 Während du weg warst' : '📜 Kriegschronik';

  if (replay) {
    return (
      <Sheet title={`${EVENT_KINDS[replay.kind]?.icon ?? ''} ${EVENT_KINDS[replay.kind]?.title ?? 'Replay'}`} onClose={() => setReplay(null)}>
        {replay.replay.type === 'space'
          ? <SpaceBattleView report={replay.replay} />
          : <GroundReplay replay={replay.replay} />}
        <button className="btn btn-primary" onClick={() => setReplay(null)}>Zurück zum Bericht</button>
      </Sheet>
    );
  }

  return (
    <Sheet title={title} onClose={onClose}>
      {away && rep.events.length > 0 && (
        <div className="wr-sum">
          {rep.lost > 0 && <span className="bad">⚠️ {rep.lost} verloren</span>}
          {rep.held > 0 && <span className="good">🛡️ {rep.held} abgewehrt</span>}
          {rep.captured > 0 && <span className="good">✅ {rep.captured} erobert</span>}
          {rep.spaceBattles > 0 && <span>🛰️ {rep.spaceBattles} Raumschlachten</span>}
        </div>
      )}
      {rep.claimLost.map((c) => (
        <p key={c.pid} className="wr-conseq bad">👑 Herrschaft über <b>{c.name}</b> verloren: {bonusText(c.bonus)} fehlt, bis du das Hauptquartier zurückholst.</p>
      ))}
      {rep.threats.length > 0 && (
        <p className="wr-conseq">🚨 Im Anflug: {rep.threats.map((t) => `${FACTIONS[t.faction]?.name ?? '?'} auf ${t.where} (${fmtDuration(t.eta)})`).join(' · ')}</p>
      )}
      {away && rep.planets.length > 0 && (
        <ul className="wr-planets">
          {rep.planets.map((p) => (
            <li key={p.pid}><span>{p.icon} {p.name}</span><span className={p.mine === 0 ? 'bad' : ''}>{p.mine}/{p.total} Gebiete dein{p.foe ? ` · ${p.foeName} halten ${p.total - p.mine}` : ''}{p.hqMine ? ' · HQ ✔' : ''}</span></li>
          ))}
        </ul>
      )}
      {list.length === 0
        ? <p className="muted">Nichts Neues an der Front. Ruhig geblieben.</p>
        : <ul className="wr-list">{list.map((e) => <Row key={e.id} game={game} e={e} onReplay={setReplay} />)}</ul>}
      <div className="row">
        {away && <button className="btn btn-small btn-ghost" onClick={() => setAll((a) => !a)}>{all ? 'Nur Neues' : 'Ganze Chronik'}</button>}
        <button className="btn btn-primary" onClick={onClose}>{away ? 'Verstanden' : 'Schließen'}</button>
      </div>
    </Sheet>
  );
}
