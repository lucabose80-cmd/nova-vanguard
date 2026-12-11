import { useEffect, useRef, useState } from 'react';
import * as B from '../game/base.js';
import * as G from '../game/engine.js';
import { CAMP_STAGES, CAMP_BUILDINGS, campStage, campNextHint } from '../game/camp.js';
import { CAMP_W, CAMP_H, drawCamp, campHotspots, campDesc } from '../pixel/campScene.js';
import Sheet from './Sheet.jsx';
import BaseSheet from './BasePanel.jsx';
import HangarPanel from './HangarPanel.jsx';
import ArchivePanel from './ArchivePanel.jsx';
import DailyCard from './DailyCard.jsx';
import FleetPanel from './FleetPanel.jsx';
import { fleetSummary } from '../game/fleet.js';
import { fmtDuration } from './format.js';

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
    let raf = 0;
    let last = 0;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const px = Math.max(1, Math.floor((canvas.clientWidth * dpr) / CAMP_W));
      if (canvas.width !== CAMP_W * px) { canvas.width = CAMP_W * px; canvas.height = CAMP_H * px; }
      return px;
    };
    const frame = (ms) => {
      raf = requestAnimationFrame(frame);
      if (ms - last < 90) return; // ~11 Bilder pro Sekunde reichen für Pixelkunst und sparen Akku
      last = ms;
      const px = fit();
      const g = gameRef.current;
      const live = stageIdx <= campStage(g); // gesperrte Stufen sind nur Vorschau
      const guards = live && stageIdx === campStage(g) ? B.defenders(g) : [];
      const garage = G.garage(g);
      const away = B.vehiclesAway(g);
      const ids = live ? Object.keys(garage.owned).filter((id) => !away.includes(id)) : ['transport'];
      ids.sort((a, b) => (a === garage.active ? -1 : b === garage.active ? 1 : 0));
      ctx.setTransform(px, 0, 0, px, 0, 0);
      ctx.imageSmoothingEnabled = false;
      drawCamp(ctx, stage.id, stage, { guards, vehicles: ids }, ms / 1000);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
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
        ) : <p className="muted">🔒 Vorschau. {stage.hint}</p>}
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
