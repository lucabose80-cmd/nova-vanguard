// Koordinierte Angriffe auf Rivalen-Stationen (Logik in game/siege.js). Am Handy: eine Karte je Rivale, aufklappbar.
import { useState } from 'react';
import * as F from '../game/fleet.js';
import * as SG from '../game/siege.js';
import { SYSTEMS } from '../game/warData.js';
import { fleetLevel } from '../game/spaceBattle.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { fmt, fmtDuration } from './format.js';

const pct = (x) => `${Math.round(x * 100)} %`;

function RivalCard({ game, actions, r }) {
  const [open, setOpen] = useState(false);
  const ready = SG.readyCruisers(game);
  const [pick, setPick] = useState(null);
  const sel = (pick ?? ready.slice(0, 3).map((c) => c.id)).filter((id) => ready.some((c) => c.id === id));
  const fleet = SG.rivalFleet(game, r.id);
  const down = SG.rivalDown(game, r.id);
  const alert = SG.rivalAlert(game, r.id);
  const inReach = SG.stationReach(game, r.id);
  const left = Math.max(0, (SG.rivalStatus(game, r.id).down ?? 0) - (game.war?.time ?? 0));
  const pv = open ? SG.siegePreview(game, r.id, sel) : null;
  const toggle = (id) => setPick(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="fleet-card">
      <b>{down ? '🔩' : '🏴'} {r.icon} {r.name} <span className="muted">Station St. {r.level} · {SYSTEMS[SG.rivalSystem(r)]?.name}</span></b>
      {down
        ? <div className="muted">Station liegt als Wrack (noch {fmtDuration(left)}), dann wird sie neu gebaut.</div>
        : <div className="muted">🛡️ Flotte St. {fleetLevel(fleet)} · <FleetMix fleet={fleet} />{alert ? ' · 🚨 Alarmbereitschaft' : ''}{!inReach ? ' · außerhalb der Stationsreichweite' : ''}</div>}
      {!down && inReach && (
        <button className="btn btn-small" onClick={() => setOpen((o) => !o)}>⚔️ Koordinierter Angriff {open ? '▴' : '▾'}</button>
      )}
      {open && pv && (
        <div className="siege">
          <div className="garrison-chips">
            {ready.map((k) => (
              <button key={k.id} className={`chip ${sel.includes(k.id) ? 'on' : ''}`} onClick={() => toggle(k.id)}>
                {k.flag ? '🚀 Flaggschiff' : `⚔️ ${F.cruiserName(F.getFleet(game).cruisers.indexOf(k))}`}
              </button>
            ))}
          </div>
          {ready.length < SG.SIEGE.minCruisers && <div className="muted">Mindestens {SG.SIEGE.minCruisers} einsatzbereite Schiffe nötig (Kreuzer mit Crew oder das Flaggschiff; nicht stationiert, nicht in Reparatur).</div>}
          <ul className="siege-mods">
            {pv.mods.list.map((m) => (
              <li key={m.id} className={m.good ? 'good' : 'bad'}>{m.good ? '✅' : '⚠️'} <b>{m.icon} {m.name}</b> <small className="muted">{m.text}</small></li>
            ))}
          </ul>
          {pv.reason
            ? <div className="war-warn">{pv.reason}</div>
            : <div className="muted">Siegchance ca. {pct(pv.chance)} · Anflug {fmtDuration(pv.travel)} · Beute 💰 {fmt(pv.loot)}. Bei Niederlage ziehen sich alle Schiffe mit Verlusten zurück.</div>}
          <button className="btn btn-primary" disabled={!!pv.reason} onClick={() => { actions.startSiege(r.id, sel); setOpen(false); }}>🚀 Angriff starten ({sel.length} Schiffe)</button>
        </div>
      )}
    </div>
  );
}

export default function SiegePanel({ game, actions }) {
  const [more, setMore] = useState(false);
  if (!game.war?.joined) return null;
  const mor = SG.morale(game);
  const near = SG.RIVALS.filter((r) => SG.stationReach(game, r.id));
  const far = SG.RIVALS.filter((r) => !SG.stationReach(game, r.id));
  return (
    <>
      <h4 id="fleet-rivals" data-guide="rivals">🏴 Rivalen-Stationen <span className="muted">Positionen auf der Karte</span></h4>
      {mor !== 0 && <div className="muted">{mor > 0 ? `🔥 Siegesmoral +${mor} Stufen` : `💤 Gedrückte Moral ${mor} Stufen`}</div>}
      {near.map((r) => <RivalCard key={r.id} game={game} actions={actions} r={r} />)}
      {far.length > 0 && (
        <button className="btn btn-small btn-ghost" style={{ minHeight: 40 }} onClick={() => setMore((m) => !m)}>
          {more ? '▴' : '▾'} {far.length} Rivalen außerhalb der Stationsreichweite
        </button>
      )}
      {more && far.map((r) => <RivalCard key={r.id} game={game} actions={actions} r={r} />)}
    </>
  );
}
