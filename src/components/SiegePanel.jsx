// Koordinierte Angriffe auf Rivalen-Stationen (Logik in game/siege.js). Am Handy: eine Karte je Rivale, aufklappbar.
import { useState } from 'react';
import * as F from '../game/fleet.js';
import * as SG from '../game/siege.js';
import { SYSTEMS } from '../game/warData.js';
import { fleetLevel } from '../game/spaceBattle.js';
import { FleetMix } from './SpaceBattleView.jsx';
import { fmt, fmtDuration } from './format.js';
import { List, ListRow, Pill, PillRow } from './ui.jsx';
import '../ui-flotte.css';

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
  const sub = down ? `Wrack · noch ${fmtDuration(left)}` : `${SYSTEMS[SG.rivalSystem(r)]?.name} · Flotte St. ${fleetLevel(fleet)}${alert ? ' · 🚨 Alarm' : ''}${!inReach ? ' · außer Reichweite' : ''}`;
  const canOpen = !down && inReach;
  return (
    <div className="fl-rival">
      <ListRow icon={down ? '🔩' : r.icon} title={`${r.name} · St. ${r.level}`} sub={sub} value={!down && inReach ? <FleetMix fleet={fleet} /> : null} onClick={canOpen ? () => setOpen((o) => !o) : undefined} chevron={canOpen} />
      {open && pv && (
        <div className="siege fl-body">
          <div className="garrison-chips">
            {ready.map((k) => (
              <button key={k.id} className={`chip ${sel.includes(k.id) ? 'on' : ''}`} onClick={() => toggle(k.id)}>
                {k.flag ? '🚀 Flaggschiff' : `⚔️ ${F.cruiserName(F.getFleet(game).cruisers.indexOf(k))}`}
              </button>
            ))}
          </div>
          {ready.length < SG.SIEGE.minCruisers && <div className="muted">Mindestens {SG.SIEGE.minCruisers} einsatzbereite Schiffe nötig (mit Crew, nicht stationiert).</div>}
          <ul className="siege-mods">
            {pv.mods.list.map((m) => (
              <li key={m.id} className={m.good ? 'good' : 'bad'}>{m.good ? '✅' : '⚠️'} <b>{m.icon} {m.name}</b> <small className="muted">{m.text}</small></li>
            ))}
          </ul>
          {pv.reason
            ? <div className="war-warn">{pv.reason}</div>
            : <div className="muted">Siegchance ca. {pct(pv.chance)} · Anflug {fmtDuration(pv.travel)} · Beute 💰 {fmt(pv.loot)}</div>}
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
    <div className="fl-stack">
      {mor !== 0 && <PillRow><Pill tone={mor > 0 ? 'good' : 'alert'} icon={mor > 0 ? '🔥' : '💤'}>{mor > 0 ? `Siegesmoral +${mor}` : `Moral ${mor}`}</Pill></PillRow>}
      <List>{near.map((r) => <RivalCard key={r.id} game={game} actions={actions} r={r} />)}</List>
      {far.length > 0 && (
        <button className="btn btn-small btn-ghost" style={{ minHeight: 40 }} onClick={() => setMore((m) => !m)}>
          {more ? '▴' : '▾'} {far.length} außerhalb der Reichweite
        </button>
      )}
      {more && <List>{far.map((r) => <RivalCard key={r.id} game={game} actions={actions} r={r} />)}</List>}
    </div>
  );
}
