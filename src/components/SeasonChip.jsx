import { useState } from 'react';
import { createPortal } from 'react-dom';
import Sheet from './Sheet.jsx';
import PixelIcon from './PixelIcon.jsx';
import { SEASON, phaseAt, planPurge, survivorQuota, bunkerSlots, bunkerPick, getAccount, getSeason, seasonTier } from '../game/season.js';
import { CLASSES, RARITIES } from '../game/data.js';

const DAY = 864e5;
const left = (ms) => (ms >= DAY ? `${Math.ceil(ms / DAY)} T` : ms >= 3600e3 ? `${Math.ceil(ms / 3600e3)} Std` : `${Math.max(1, Math.ceil(ms / 60e3))} Min`);

/** Schlanker Saison-Chip in der Kopfzeile; Details im Sheet (Handy: eine Zeile, Rest auf Tippen). */
export default function SeasonChip({ game, actions }) {
  const [open, setOpen] = useState(false);
  const ph = phaseAt(game);
  const report = getSeason(game).report;
  const cls = ph.id === 'purge' ? 'alarm' : ph.id === 'omens' ? 'warn' : '';
  return (
    <>
      <button className={`season-chip ${cls}`} onClick={() => setOpen(true)} title="Saison und Purge">
        <PixelIcon name={report ? 'memorial' : 'emblem'} size={16} />
        {' '}{report ? 'Rückblick' : left(ph.id === 'purge' ? ph.seasonLeft : ph.left)}
      </button>
      {(open || report) && createPortal(
        <SeasonSheet game={game} actions={actions} onClose={() => { setOpen(false); if (report) actions.dismissReport(); }} />,
        document.body,
      )}
    </>
  );
}

function SeasonSheet({ game, actions, onClose }) {
  const ph = phaseAt(game);
  const season = getSeason(game);
  const report = season.report;
  const plan = planPurge(game);
  const q = survivorQuota(game);
  const slots = bunkerSlots(game);
  const picked = bunkerPick(game);
  const acc = getAccount(game);
  const tier = seasonTier(game);

  return (
    <Sheet title={`Saison ${season.id}: ${ph.label}`} onClose={onClose}>
      <div className="season-sheet">
        <div className={`season-banner ${ph.id}`}>
          <PixelIcon name="emblem" size={44} />
          <div>
            <b>{ph.icon} {ph.label}</b>
            <div className="muted">{ph.id === 'purge' ? 'Der Schwarm greift an.' : `Phase ${ph.index + 1} von ${SEASON.phases.length}`}</div>
          </div>
          <PixelIcon name="nest" size={44} className="nest" />
        </div>
        {report && (
          <div className="card">
            <b><PixelIcon name="memorial" size={18} /> Rückblick Saison {report.seasonId}</b>
            <p>
              Der Purge hat die Galaxie überrollt. {report.fallen} von {report.crew} Figuren sind gefallen, {report.kept} haben überlebt
              {report.bunkered > 0 ? ` (${report.bunkered} im Bunker)` : ''}. Die Gefallenen stehen im Ehrenmal.
              {report.hangar ? ' Ein Fahrzeug ist im Hangar geblieben.' : ' Alle Fahrzeuge sind zerstört, die Baupläne bleiben (Neubau 25 %).'}
              {' '}Die Kampagne ist befallen, nur Kepler-7 Gebiet 1 hält. Dein Wiederaufbau-Bonus läuft einige Tage.
            </p>
          </div>
        )}

        <div className="phases">
          {SEASON.phases.map((p, i) => (
            <span key={p.id} className={i === ph.index ? 'now' : ''}>{p.icon} {p.label}</span>
          ))}
        </div>
        <div className="muted">
          {ph.id === 'purge' ? 'Der Purge greift an. ' : `Nächste Phase in ${left(ph.left)}. `}
          Der Purge kommt in {left(ph.seasonLeft)}.
        </div>

        <h4>Erwartete Verluste</h4>
        <div className="loss">
          <b>{plan.crew - plan.survivors.length} von {plan.crew}</b> Figuren fallen
          {' '}<span className="muted">({Math.round(plan.lossShare * 100)} %)</span>
        </div>
        <div className="muted">
          Es überleben höchstens {q.total}: {q.base} Grundkontingent, +{q.contrib} Beitrag, +{q.galaxy} Galaxie-Ergebnis.
          Mindestens die Hälfte fällt, der Kommandant überlebt immer.
        </div>

        <h4><PixelIcon name="bunker" size={20} /> Bunker ({picked.length}/{slots})</h4>
        <div className="muted">Bunkerfiguren behalten bis Level {SEASON.bunkerCap}, alle anderen höchstens {SEASON.levelCap}. Plätze zählen zum Kontingent.</div>
        <div className="bunker-list">
          {game.roster.map((c) => {
            const on = picked.includes(c.id);
            const sure = plan.survivors.includes(c.id);
            return (
              <button key={c.id} className={`chip ${on ? 'on' : ''}`} disabled={!on && picked.length >= slots} onClick={() => actions.toggleBunker(c.id)}
                title={sure ? 'überlebt' : 'fällt'}>
                {CLASSES[c.classId]?.icon ?? ''} {c.name} · Lv {c.level} {sure ? '✓' : '✕'}
              </button>
            );
          })}
        </div>

        <details>
          <summary>Was der Purge nimmt</summary>
          <ul>
            <li>Fahrzeuge werden zerstört{plan.hangar ? ', eines bleibt im Hangar' : ''}. Baupläne bleiben, Neubau kostet 25 %.</li>
            <li>Die Kampagne ist befallen, nur Kepler-7 Gebiet 1 bleibt.</li>
            <li>Credits: höchstens {SEASON.creditKeep.toLocaleString('de-DE')} bleiben.</li>
            <li>Der Galaxiekrieg beginnt neu (Purge und KI besetzen die Karte, Heimatplanet bleibt).</li>
            <li>Bleibt: Kommando-Baum, Erfolge, Statistik, Ehrenmal. Gefallene ab Level {SEASON.legendLevel} werden Ausbilder.</li>
          </ul>
        </details>

        <details>
          <summary>Beitrag und Archiv</summary>
          <div className="muted">Beitrag {season.points} Punkte (Stufe {tier} von {SEASON.contribMax}), Galaxie-Ergebnis: {SEASON.galaxyTiers[season.galaxyTier - 1] ?? 'noch keins'}.</div>
          <div className="memorial-head"><PixelIcon name="memorial" size={28} /><span className="muted">Ehrenmal: {acc.memorial.length} Gefallene</span></div>
          <div className="muted">Veteranen-Saisons: {acc.veteran}.</div>
          {acc.memorial.slice(0, 8).map((m, i) => (
            <div key={i} className="muted">🕯 {m.name}, {CLASSES[m.classId]?.name} Lv {m.level} ({RARITIES[m.rarity]?.name}), Saison {m.season}</div>
          ))}
        </details>
      </div>
    </Sheet>
  );
}
