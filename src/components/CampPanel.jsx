import { startLoop } from '../pixel/sceneLoop.js';
import { useEffect, useRef, useState } from 'react';
import * as B from '../game/base.js';
import * as G from '../game/engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint, campStationView, campFleetView } from '../game/camp.js';
import * as SR from '../game/stationRaid.js';
import { CAMP_W, CAMP_H, drawCamp, campHotspots, campDesc, startCampGroundRaid, startSpaceRaid, newBanner } from '../pixel/campScene.js';
import Sheet from './Sheet.jsx';
import BaseSheet from './BasePanel.jsx';
import HangarPanel from './HangarPanel.jsx';
import ArchivePanel from './ArchivePanel.jsx';
import DailyCard from './DailyCard.jsx';
import FleetPanel from './FleetPanel.jsx';
import { fleetSummary } from '../game/fleet.js';
import { fmtDuration } from './format.js';

import { dailyList } from '../game/daily.js';

const TILE_SUB = { hq: 'Missionen losschicken', guard: 'Basis verteidigen', hangar: 'Fahrzeuge kaufen', lab: 'Forschung & Relikte', board: 'Tagesaufträge abholen' };
const pct = (x) => `${Math.round(x * 100)} %`;

/** Pixelszene des Lagers: zeichnet die gewählte Stufe, Wachen und geparkte Fahrzeuge. */
function CampCanvas({ game, stageIdx }) {
  const ref = useRef(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  const stage = CAMP_STAGES[stageIdx];
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    let last = 0;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const px = Math.max(1, Math.floor((canvas.clientWidth * dpr) / CAMP_W));
      if (canvas.width !== CAMP_W * px) { canvas.width = CAMP_W * px; canvas.height = CAMP_H * px; }
      return px;
    };
    const rt = { raid: null, banner: null, baseSeen: undefined, stSeen: undefined, last: 0 };
    const frame = (ms) => {
      if (ms - last < 90) return; // ~11 Bilder pro Sekunde reichen für Pixelkunst und sparen Akku
      const dt = Math.min(0.25, last ? (ms - last) / 1000 : 0.09);
      last = ms;
      // Liegt eine Zwischensequenz darüber, bleibt die Animation stehen und wird danach abgespielt
      if (document.querySelector('.cutscene')) return;
      const px = fit();
      const g = gameRef.current;
      const cur = campStage(g);
      const live = stageIdx <= cur; // gesperrte Stufen sind nur Vorschau
      const guards = live && stageIdx === cur ? B.defenders(g) : [];
      const garage = G.garage(g);
      const away = B.vehiclesAway(g);
      const army = live ? G.armyList(g) : [];
      const groundStage = stage.env === 'ground';
      // Bodenlager: Armee-Begleiter stehen in einer eigenen Reihe vorn, nicht im Hangar-Platz
      const ids = live ? Object.keys(garage.owned).filter((id) => !away.includes(id) && !(groundStage && army.includes(id) && G.vehicleCount(g, id) <= army.filter((a) => a === id).length + (garage.active === id ? 1 : 0))) : ['transport'];
      ids.sort((a, b) => (a === garage.active ? -1 : b === garage.active ? 1 : 0));
      const ground = stage.env === 'ground';
      // Neue Überfälle erkennen (beim Öffnen des Tabs wird nur der Stand gemerkt, nicht abgespielt)
      const lr = g.base?.lastRaid ?? null;
      const bKey = lr ? `${lr.won}|${lr.loot}|${lr.lost}|${lr.faction}|${lr.defenders}|${lr.chance}|${lr.n ?? ''}` : '';
      const h0 = g.siege?.raid?.history?.[0] ?? null;
      const sKey = h0 ? `${h0.t}|${h0.name}` : '';
      if (rt.baseSeen === undefined) { rt.baseSeen = bKey; rt.stSeen = sKey; }
      if (bKey !== rt.baseSeen) {
        rt.baseSeen = bKey;
        if (lr && !document.hidden) {
          if (ground && stageIdx === cur && !rt.raid) rt.raid = startCampGroundRaid(stage.id, lr, B.defenders(g), B.baseTier(g).approach, Math.floor(ms / 100));
          else rt.banner = newBanner(lr.won ? 'Überfall abgewehrt' : 'Basis überfallen', lr.won ? 'good' : 'danger');
        }
      }
      if (sKey !== rt.stSeen) {
        rt.stSeen = sKey;
        if (h0 && !document.hidden) {
          if (stage.id === 'station' && stageIdx === cur && !rt.raid) rt.raid = startSpaceRaid({ won: h0.won, src: h0.src }, Math.floor(ms / 100), campFleetView(g));
          else rt.banner = newBanner(h0.won ? 'Station verteidigt' : 'Station getroffen', h0.won ? 'good' : 'danger');
        }
      }
      const sv = campStationView(g, SR);
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      const view = { fleet: stage.id === 'station' ? campFleetView(g) : null, guards, vehicles: ids, army: groundStage ? army : [], raid: rt.raid, banner: rt.banner, dt, hurt: sv.hurt, wreck: sv.wreck && stage.id !== 'camp' && !ground, inc: stageIdx === cur ? sv.inc : null };
      drawCamp(ctx, stage.id, stage, view, ms / 1000);
      if (rt.raid?.done) rt.raid = null;
      if (rt.banner && rt.banner.t > 3.2) rt.banner = null;
    };
    return startLoop(frame);
  }, [stage, stageIdx]);
  return <canvas ref={ref} className="camp-canvas" aria-label={`${stage.name}: ${campDesc(stage.id)}`} />;
}

/** Lager-Tab: große Lagerszene, Gebäude antippen. */
export default function CampPanel({ game, actions }) {
  const cur = campStage(game);
  const [viewIdx, setView] = useState(null);
  const idx = viewIdx ?? cur;
  const stage = CAMP_STAGES[idx];
  const open = idx <= cur;
  const [sheet, setSheet] = useState(null);
  // Einführung (GuideCard) öffnet die Werft
  useEffect(() => {
    const on = (e) => setSheet(e.detail?.sheet ?? null);
    window.addEventListener('nv-guide-sheet', on);
    return () => window.removeEventListener('nv-guide-sheet', on);
  }, []);
  const sum = B.baseSummary(game);
  const raid = B.raidClash(game);
  const hot = campHotspots(stage.id);
  const hint = campNextHint(game);
  const ready = sum.ready > 0;
  const hangarOpen = G.hangarUnlocked(game);
  const fleet = fleetSummary(game);
  const sv = campStationView(game, SR);

  const badge = (id) => {
    if (!open) return '';
    if (id === 'hq') return ready ? '!' : sum.running ? `${sum.running}/${sum.slots}` : '';
    if (id === 'guard') return sum.raids && sum.shield <= 0 ? pct(raid.chance) : '';
    if (id === 'hangar') return hangarOpen ? '' : '🔒';
    return '';
  };

  return (
    <div className="camp">
      <div className="camp-stages" role="group" aria-label="Lagerstufe ansehen">
        {CAMP_STAGES.map((s, i) => (
          <button key={s.id} className={`camp-stage ${i === idx ? 'on' : ''} ${i > cur ? 'locked' : ''}`} onClick={() => setView(i === cur ? null : i)} aria-label={s.name} title={s.name}>
            {i > cur ? '🔒' : s.icon}
          </button>
        ))}
      </div>

      <div className="camp-view">
        <CampCanvas game={game} stageIdx={idx} />
        {CAMP_BUILDINGS.map((b) => {
          const r = hot[b.id];
          if (!r) return null;
          const bd = badge(b.id);
          return (
            <button
              key={b.id}
              className={`camp-hot ${open ? '' : 'off'} ${b.id === 'hq' && ready ? 'alert' : ''}`}
              style={{ left: `${(r[0] / CAMP_W) * 100}%`, top: `${(r[1] / CAMP_H) * 100}%`, width: `${(r[2] / CAMP_W) * 100}%`, height: `${(r[3] / CAMP_H) * 100}%` }}
              disabled={!open}
              onClick={() => { setSheet(b.sheet); if (b.sheet === 'lab') actions.seeRelics(); }}
              aria-label={b.name}
            >
              <span className="camp-tag">{b.icon} <small>{b.name}</small>{bd && <b>{bd}</b>}</span>
            </button>
          );
        })}
      </div>

      {open && <p className="muted camp-scene-help">Im Bild: 🛡️ deine Wache, 🚚 geparkte Fahrzeuge (auf Mission fehlen sie), 🛰️ Begleitschiffe der Station. Die Kacheln darunter öffnen die Menüs.</p>}

      <div className="camp-info">
        <b>{stage.icon} {open ? B.baseName(game) : stage.name}</b>
        {open ? (
          <div className="camp-chips">
            <span title="Verteidiger">🛡️ {sum.defenders}/{sum.tier.defenders}</span>
            <span title="Missionen unterwegs">🧭 {sum.running}/{sum.slots}</span>
            {sum.raids
              ? (sum.shield > 0 ? <span>🎯 {fmtDuration(sum.shield)}</span> : <span title="Abwehrchance · nächster Überfall">⚔️ {pct(raid.chance)} · ⏱️ {fmtDuration(sum.nextRaid)}</span>)
              : <span className="muted">Keine Überfälle</span>}
          </div>
        ) : <p className="muted">🔒 Vorschau. {stage.id === 'station' && sv.wreck ? 'Die alte Station ist als Wrack im Orbit. Neubau in der Werft (günstiger als der Erstbau).' : stage.hint}</p>}
        {open && (
          <div className="camp-tiles" data-guide="camp-tiles">
            {CAMP_BUILDINGS.map((b) => {
              const bd = b.id === 'board' ? (dailyList(game).filter((q) => q.ready).length || '') : badge(b.id);
              const locked = b.id === 'hangar' && !hangarOpen;
              return (
                <button key={b.id} className="camp-tile" onClick={() => { setSheet(b.sheet); if (b.sheet === 'lab') actions.seeRelics(); }}>
                  <span className="ct-icon">{locked ? '🔒' : b.icon}</span>
                  <span><b>{b.name}</b><small>{TILE_SUB[b.id]}</small></span>
                  {bd !== '' && <span className="ct-badge">{bd}</span>}
                </button>
              );
            })}
          </div>
        )}
        {open && idx === cur && (sv.inc || sv.hurt) && (
          <button className="btn camp-fleet" onClick={() => setSheet('fleet')}>
            {sv.inc ? '🚨 Angriff im Anflug: zur Abwehr' : '🔧 Station beschädigt: Reparatur'}
          </button>
        )}
        {open && idx === cur && hint && <p className="muted camp-hint">Nächste Stufe: {hint}</p>}
        {open && idx < cur && <p className="muted camp-hint">So sah dein Lager früher aus.</p>}
        {(G.spaceUnlocked(game) || G.hasShip(game)) && (
          <button className={`btn ${fleet.ship ? '' : 'btn-primary'} camp-fleet`} onClick={() => setSheet('fleet')}>
            🚀 Werft & Flotte
            <small className="muted"> {fleet.ship ? '✓ Schiff' : 'Schiff bauen'}{fleet.station ? ` · 🛰️ ${fleet.busy}/${fleet.cruisers} Kreuzer im Einsatz` : ''}</small>
          </button>
        )}
      </div>

      {sheet === 'missions' && <BaseSheet game={game} actions={actions} part="missions" onClose={() => setSheet(null)} />}
      {sheet === 'guard' && <BaseSheet game={game} actions={actions} part="guard" onClose={() => setSheet(null)} />}
      {sheet === 'hangar' && (
        <Sheet title="Hangar" onClose={() => setSheet(null)}>
          {hangarOpen ? <HangarPanel game={game} actions={actions} /> : <p className="muted">Der Hangar öffnet sich nach dem ersten Gebiet.</p>}
        </Sheet>
      )}
      {sheet === 'fleet' && (
        <Sheet title="Werft & Flotte" onClose={() => setSheet(null)}>
          <FleetPanel game={game} actions={actions} />
        </Sheet>
      )}
      {sheet === 'lab' && (
        <Sheet title="Forschung & Relikte" onClose={() => setSheet(null)}>
          <ArchivePanel game={game} actions={actions} />
        </Sheet>
      )}
      {sheet === 'board' && (
        <Sheet title="Aufträge & Erfolge" onClose={() => setSheet(null)}>
          <DailyCard game={game} actions={actions} />
        </Sheet>
      )}
    </div>
  );
}
