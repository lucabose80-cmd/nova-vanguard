import { startLoop } from '../pixel/sceneLoop.js';
import { useEffect, useRef, useState } from 'react';
import * as B from '../game/base.js';
import * as G from '../game/engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint, campStationView, campFleetView, campShipFleetView } from '../game/camp.js';
import * as SR from '../game/stationRaid.js';
import { CAMP_W, CAMP_H, drawCamp, campHotspots, campDesc, startCampGroundRaid, startSpaceRaid, newBanner } from '../pixel/campScene.js';
import Sheet from './Sheet.jsx';
import BaseSheet from './BasePanel.jsx';
import HangarPanel from './HangarPanel.jsx';
import ArchivePanel from './ArchivePanel.jsx';
import DailyCard from './DailyCard.jsx';
import FleetPanel from './FleetPanel.jsx';
import KasernePanel from './KasernePanel.jsx';
import { slotCount, companies as allCompanies } from '../game/barracks.js';
import { fleetSummary } from '../game/fleet.js';
import { fmtDuration } from './format.js';
import { HubGrid, HubTile, Pill, PillRow, List, ListRow } from './ui.jsx';
import { dataFree, getRelics } from '../game/meta.js';
import '../ui-lager.css';

import { dailyList } from '../game/daily.js';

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
      const guards = live && stageIdx === cur ? B.sceneGuards(g) : [];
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
          if (ground && stageIdx === cur && !rt.raid && !g.flagship) rt.raid = startCampGroundRaid(stage.id, lr, B.defenders(g), B.baseTier(g).approach, Math.floor(ms / 100));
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
      const view = { fleet: stage.id === 'station' ? campFleetView(g) : stage.id === 'ship' && live ? campShipFleetView(g) : null, guards, vehicles: ids, army: groundStage ? army : [], raid: rt.raid, banner: rt.banner, dt, hurt: sv.hurt, wreck: sv.wreck && stage.id !== 'camp' && !ground, inc: stageIdx === cur ? sv.inc : null };
      drawCamp(ctx, stage.id, stage, view, ms / 1000);
      if (rt.raid?.done) rt.raid = null;
      if (rt.banner && rt.banner.t > 3.2) rt.banner = null;
    };
    return startLoop(frame);
  }, [stage, stageIdx]);
  return <canvas ref={ref} className="camp-canvas" aria-label={`${stage.name}: ${campDesc(stage.id)}`} />;
}

/** Lager-Tab: Lagerszene, Kennzahlen als Pillen, darunter ein Raster mit sechs Kacheln. */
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
  const fleetOpen = G.spaceUnlocked(game) || G.hasShip(game);
  const fleet = fleetSummary(game);
  const sv = campStationView(game, SR);
  const alarm = idx === cur && (sv.inc || sv.hurt);
  const orders = dailyList(game).filter((q) => q.ready).length;
  const openOrders = dailyList(game).filter((q) => !q.claimed).length;
  const research = game.research?.active;
  const relicsNew = getRelics(game).unseen > 0;
  const lowGuard = sum.raids && sum.shield <= 0 && raid.chance < 0.3;
  const openSheet = (b) => { setSheet(b.sheet === 'hangar' && game.flagship ? 'kaserne' : b.sheet); if (b.sheet === 'lab') actions.seeRelics(); };
  const go = (id) => openSheet(CAMP_BUILDINGS.find((b) => b.id === id));

  return (
    <div className="camp">
      <div className="camp-view">
        <CampCanvas game={game} stageIdx={idx} />
        {CAMP_BUILDINGS.map((b) => {
          const r = hot[b.id];
          if (!r) return null;
          return (
            <button
              key={b.id}
              className={`camp-hot ${open ? '' : 'off'} ${b.id === 'hq' && ready ? 'alert' : ''}`}
              style={{ left: `${(r[0] / CAMP_W) * 100}%`, top: `${(r[1] / CAMP_H) * 100}%`, width: `${(r[2] / CAMP_W) * 100}%`, height: `${(r[3] / CAMP_H) * 100}%` }}
              disabled={!open}
              onClick={() => openSheet(b)}
              aria-label={b.name}
            >
              <span className="camp-tag">{b.icon}</span>
            </button>
          );
        })}
        <button className="camp-stagebtn" onClick={() => setSheet('stages')} aria-label="Lagerstufe ansehen">
          {open ? stage.icon : '🔒'} <b>{open ? B.baseName(game) : stage.name}</b> <span aria-hidden="true">▾</span>
        </button>
        <button className="camp-qbtn" onClick={() => setSheet('help')} aria-label="Erklärung">?</button>
      </div>

      <PillRow className="camp-pills">
        {!open && <Pill tone="off" icon="🔒">Vorschau</Pill>}
        {alarm && (
          <Pill tone="alert" icon={sv.inc ? '🚨' : '🔧'} onClick={() => setSheet('fleet')}>
            {sv.inc ? 'Angriff im Anflug' : 'Station beschädigt'}
          </Pill>
        )}
        {open && <>
          <Pill icon="🛡️" title="Verteidiger" tone={lowGuard ? 'alert' : undefined} onClick={() => go('guard')}>{sum.defenders}/{sum.tier.defenders}</Pill>
          <Pill icon="🧭" title="Missionen unterwegs" onClick={() => go('hq')}>{sum.running}/{sum.slots}</Pill>
          {sum.raids
            ? (sum.shield > 0
              ? <Pill icon="🎯" tone="good" title="Schutz vor Überfällen">{fmtDuration(sum.shield)}</Pill>
              : <Pill icon="⚔️" tone={lowGuard ? 'alert' : undefined} title="Abwehrchance · nächster Überfall">{pct(raid.chance)} · {fmtDuration(sum.nextRaid)}</Pill>)
            : <Pill tone="off" icon="🕊️">Ruhig</Pill>}
        </>}
      </PillRow>

      {open && (
        <HubGrid className="camp-tiles" data-guide="camp-tiles">
          <HubTile icon="🎖️" title="Missionen" sub={ready ? `${sum.ready} zurück` : `${sum.running}/${sum.slots} unterwegs`} badge={ready ? '!' : ''} onClick={() => go('hq')} />
          <HubTile icon="🛡️" title="Wache" sub={`${sum.defenders}/${sum.tier.defenders} Verteidiger`} tone={lowGuard ? 'alert' : undefined} badge={sum.raids && sum.shield <= 0 ? pct(raid.chance) : ''} badgeTone={lowGuard ? 'alert' : 'muted'} onClick={() => go('guard')} />
          {fleetOpen
            ? <HubTile icon="🚀" title="Flotte" sub={fleet.ship ? (fleet.station ? `${fleet.busy}/${fleet.cruisers} Kreuzer im Einsatz` : 'Schiff bereit') : 'Schiff bauen'} tone={alarm ? 'alert' : fleet.ship ? undefined : 'accent'} badge={alarm ? '!' : ''} badgeTone="alert" onClick={() => setSheet('fleet')} />
            : <HubTile icon="🔒" title="Flotte" sub="Nach Kepler-7" tone="muted" onClick={() => setSheet('fleet-locked')} />}
          {game.flagship
            ? <HubTile icon="🎖️" title="Kaserne" sub={`${allCompanies(game).length}/${slotCount(game)} Kompanien`} onClick={() => setSheet('kaserne')} />
            : <HubTile icon={hangarOpen ? '🚚' : '🔒'} title="Hangar" sub={hangarOpen ? `${Object.keys(G.garage(game).owned).length} Fahrzeuge` : 'Gesperrt'} onClick={() => go('hangar')} />}
          <HubTile icon="🔬" title="Labor" sub={research ? 'Forschung läuft' : `${dataFree(game)} Daten frei`} badge={relicsNew ? '!' : ''} onClick={() => go('lab')} />
          <HubTile icon="📋" title="Aufträge" sub={orders ? `${orders} bereit` : `${openOrders} offen`} badge={orders || ''} onClick={() => go('board')} />
        </HubGrid>
      )}

      {sheet === 'stages' && (
        <Sheet title="Lagerstufe" onClose={() => setSheet(null)}>
          <List>
            {CAMP_STAGES.map((s, i) => (
              <ListRow key={s.id} icon={i > cur ? '🔒' : s.icon} title={s.name} value={i === cur ? 'aktuell' : i < cur ? 'früher' : 'Vorschau'}
                tone={i === idx ? 'accent' : undefined} onClick={() => { setView(i === cur ? null : i); setSheet(null); }} />
            ))}
          </List>
        </Sheet>
      )}
      {sheet === 'help' && (
        <Sheet title={`${stage.icon} ${stage.name}`} onClose={() => setSheet(null)}>
          <div className="lager-help">
            <p>{campDesc(stage.id)}</p>
            {open && <p>{game.flagship ? 'Im Bild: 🛰️ Begleitschiffe der Station; deine Kompanien kämpfen unsichtbar.' : 'Im Bild: 🛡️ deine Wache, 🚚 geparkte Fahrzeuge (auf Mission fehlen sie), 🛰️ Begleitschiffe der Station.'} Die Kacheln darunter öffnen die Menüs.</p>}
            {open && idx === cur && hint && <p><b>Nächste Stufe:</b> {hint}</p>}
            {open && idx < cur && <p>So sah dein Lager früher aus.</p>}
            {!open && <p>🔒 {stage.id === 'station' && sv.wreck ? 'Die alte Station ist als Wrack im Orbit. Neubau in der Werft (günstiger als der Erstbau).' : stage.hint}</p>}
          </div>
        </Sheet>
      )}
      {sheet === 'missions' && <BaseSheet game={game} actions={actions} part="missions" onClose={() => setSheet(null)} />}
      {sheet === 'guard' && <BaseSheet game={game} actions={actions} part="guard" onClose={() => setSheet(null)} />}
      {sheet === 'hangar' && (
        <Sheet title="Hangar" onClose={() => setSheet(null)}>
          {hangarOpen ? <HangarPanel game={game} actions={actions} /> : <p className="muted">Der Hangar öffnet sich nach dem ersten Gebiet.</p>}
        </Sheet>
      )}
      {sheet === 'kaserne' && (
        <Sheet title="Kaserne" onClose={() => setSheet(null)}>
          <KasernePanel game={game} actions={actions} />
        </Sheet>
      )}
      {sheet === 'fleet-locked' && (
        <Sheet title="Flotte" onClose={() => setSheet(null)}>
          <p className="muted">🔒 Ganz Kepler-7 erobern, dann in der Werft das Raumschiff bauen.</p>
        </Sheet>
      )}
      {sheet === 'fleet' && (
        <Sheet title="Werft & Flotte" onClose={() => setSheet(null)}>
          <FleetPanel game={game} actions={actions} />
        </Sheet>
      )}
      {sheet === 'lab' && (
        <Sheet title="Labor" onClose={() => setSheet(null)}>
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
