import { useState } from 'react';
import { createPortal } from 'react-dom';
import Sheet from './Sheet.jsx';
import PixelIcon from './PixelIcon.jsx';
import { getRig } from '../pixel/rig/rig.js';
import '../pixel/rig/purge.js';
import * as S from '../game/season.js';
import { catchupSummary } from '../game/catchup.js';
import { CLASSES, RARITIES } from '../game/data.js';
import { fmt } from './format.js';

const DAY = 864e5;
const left = (ms) => (ms >= DAY ? `${Math.ceil(ms / DAY)} T` : ms >= 3600e3 ? `${Math.ceil(ms / 3600e3)} Std` : `${Math.max(1, Math.ceil(ms / 60e3))} Min`);

/** Schlanker Saison-Chip in der Kopfzeile; Details im Sheet (Handy: eine Zeile, Rest auf Tippen). */
export default function SeasonChip({ game, actions }) {
  const [open, setOpen] = useState(false);
  const ph = S.phaseAt(game);
  const report = S.getSeason(game).report;
  const cls = ph.id === 'purge' ? 'alarm' : ph.id === 'omens' ? 'warn' : '';
  return (
    <>
      <button className={`season-chip ${cls}`} onClick={() => setOpen(true)} title="Saison und Ereignis">
        {report ? <><PixelIcon name="memorial" size={16} /> Rückblick</> : ph.index >= 1 ? <><PixelIcon name="emblem" size={16} /> {left(ph.id === 'purge' ? ph.seasonLeft : ph.left)}</> : <>🚩 Saison {S.getSeason(game).id}</>}
      </button>
      {(open || report) && createPortal(
        <SeasonSheet game={game} actions={actions} onClose={() => { setOpen(false); if (report) actions.dismissReport(); }} />,
        document.body,
      )}
    </>
  );
}

const thumbs = new Map();
/** Standbild eines Gegners (Rig-Schlüssel wie enemy.sprite) für Listen. */
function foeUrl(id) {
  if (thumbs.has(id)) return thumbs.get(id);
  let url = null;
  try { url = getRig(id).idle[0].img.toDataURL(); } catch { /* ohne Grafik */ }
  thumbs.set(id, url);
  return url;
}

function Foes({ ids, win }) {
  return (
    <div className={`wave-foes ${win === false ? 'lost' : ''}`}>
      {ids.map((id, i) => { const u = foeUrl(id); return u ? <img key={i} src={u} alt="" draggable="false" /> : null; })}
    </div>
  );
}

function Bar({ value, max, label }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="season-bar" title={label}>
      <i style={{ width: `${pct}%` }} />
      <span>{label}</span>
    </div>
  );
}

function SeasonSheet({ game, actions, onClose }) {
  const [now] = useState(Date.now);
  const ph = S.phaseAt(game);
  const season = S.getSeason(game);
  const C = S.cfg(game);
  const report = season.report;
  const plan = S.planPurge(game);
  const q = S.survivorQuota(game);
  const slots = S.bunkerSlots(game);
  const picked = S.bunkerPick(game);
  const bastion = S.bastionPick(game);
  const acc = S.getAccount(game);
  const tier = S.seasonTier(game);
  const points = Math.floor(season.points ?? 0);
  const nextStep = C.contribSteps[tier] ?? null;
  const open = S.defenseOpen(game);
  const wave = S.waveStatus(game);
  const daily = S.dailyOf(game);
  const last = season.lastResult;
  const front = S.frontProgress(game);
  // Das Ereignis ist erst mit den Vorboten sichtbar (nicht von Saisonbeginn an)
  const revealed = ph.index >= 1;
  const donations = [0.01, 0.1, 0.5].map((f) => Math.floor(game.credits * f));

  return (
    <Sheet title={revealed ? `${C.eventName}: ${ph.label}` : `Saison ${season.id}: ${ph.label}`} onClose={onClose}>
      <div className="season-sheet">
        {revealed && <div className={`season-banner ${ph.id}`}>
          <PixelIcon name="emblem" size={44} />
          <div>
            <b>{ph.icon} {ph.label}</b>
            <div className="muted">{ph.id === 'purge' ? 'Der Schwarm greift an.' : `Phase ${ph.index + 1} von ${C.phases.length}`}</div>
          </div>
          <PixelIcon name="nest" size={44} className="nest" />
        </div>}
        {report && (
          <div className="card">
            <b><PixelIcon name="memorial" size={18} /> Rückblick: {report.eventName} (Saison {report.seasonId})</b>
            <p>
              {report.fallen} von {report.crew} Figuren sind gefallen, {report.kept} haben überlebt
              {report.bunkered > 0 ? ` (${report.bunkered} im Bunker)` : ''}. Die Gefallenen stehen im Ehrenmal.
              {report.hangar ? ' Ein Fahrzeug ist im Hangar geblieben.' : ' Alle Fahrzeuge sind zerstört, die Baupläne bleiben (Neubau 25 %).'}
              {' '}Die Kampagne ist befallen, nur Kepler-7 Gebiet 1 hält. Dein Wiederaufbau-Bonus läuft einige Tage.
            </p>
            <p>
              Dein Beitrag: {Math.floor(report.points)} Punkte (Stufe {report.tier}), Galaxie-Ergebnis: {C.galaxyTiers[report.galaxyTier - 1] ?? 'keins'}.
              {report.title ? ` Titel: „${report.title}“.` : ''}
              {report.cosmetics?.length ? ` Kosmetik: ${report.cosmetics.join(', ')}.` : ''}
              {report.commandPoints ? ` +${report.commandPoints} Kommandopunkte.` : ''}
            </p>
            {(report.grace || report.archive > 0) && (
              <p className="muted">
                {report.grace ? 'Schonfrist: Du warst erst kurz dabei, deine Überlebenden behalten ihr Level. ' : ''}
                {report.archive > 0 ? `Kriegsarchiv: +${report.archive} Kommandopunkte.` : ''}
              </p>
            )}
          </div>
        )}
        <CatchupCard game={game} />

        {!revealed && <div className="muted">Der Krieg um die Galaxie läuft. Baue deine Crew aus und erobere Planeten.</div>}
        {revealed && <><div className="phases">
          {C.phases.map((p, i) => (
            <span key={p.id} className={i === ph.index ? 'now' : ''}>{p.icon} {p.label}</span>
          ))}
        </div>
        <div className="muted">
          {ph.index === C.phases.length - 1 ? `${C.enemyName} greifen an. ` : `Nächste Phase in ${left(ph.left)}. `}
          Das Finale endet in {left(ph.seasonLeft)}.
        </div>
        {ph.id === 'purge' && <div className="muted">⚠️ Im Finale ruhen alle Kämpfe zwischen Spielern. Alle stehen gegen {C.enemyName}.</div>}
        {open && <Bar value={front} max={1} label={`Front: ${Math.round(front * 100)} %`} />}</>}

        {revealed && (open ? (
          <>
            <h4>Abwehr</h4>
            <Bar value={points - (C.contribSteps[tier - 1] ?? 0)} max={(nextStep ?? points) - (C.contribSteps[tier - 1] ?? 0) || 1} label={`${points} Punkte · Stufe ${tier}/${C.contribMax}${nextStep ? ` · nächste bei ${nextStep}` : ' · Maximum'}`} />
            <button className="btn btn-primary btn-wide" disabled={!wave.ok} onClick={actions.fightWave}>
              ⚔️ Welle bekämpfen
              <small> {wave.limit ? `(Tageslimit erreicht, morgen wieder)` : wave.wait > 0 ? `(gleich bereit)` : `${wave.n}/${wave.max} heute · ×${wave.weight}`}</small>
            </button>
            {last?.foes && <Foes ids={last.foes} win={last.win} />}
            {last && <div className="muted">Letzte Welle: {last.win ? '✅ gewonnen' : '❌ verloren'}, +{Math.round(last.points * 10) / 10} Punkte</div>}
            {!last && wave.ok && <Foes ids={S.waveLineup(wave.n)} />}
            <div className="dev-row">
              <button className="chip" disabled={daily.scouted} onClick={actions.scout}>📡 Funkdienst {daily.scouted ? '✓' : `+${C.defense.scoutPoints}`}</button>
              {donations.map((a, i) => (
                <button key={i} className="chip" disabled={a <= 0 || daily.donated >= C.defense.donateCap} onClick={() => actions.donate(a)}>
                  💰 {['1 %', '10 %', '50 %'][i]} <small>+{Math.round(S.donationPoints(game, a) * 10) / 10}</small>
                </button>
              ))}
            </div>
            <div className="muted">Spenden zählen mit der Wurzel, heute {Math.round(daily.donated)}/{C.defense.donateCap}.</div>
            <details open>
              <summary>Bastion besetzen ({bastion.length}/{C.defense.bastionSlots}, {C.defense.bastionRate} Punkte/Std je Figur, auch offline)</summary>
              <div className="bunker-list">
                {game.roster.map((c) => (
                  <button key={c.id} className={`chip ${bastion.includes(c.id) ? 'on' : ''}`} disabled={!bastion.includes(c.id) && bastion.length >= C.defense.bastionSlots} onClick={() => actions.toggleBastion(c.id)}>
                    {CLASSES[c.classId]?.icon ?? ''} {c.name} · Lv {c.level}
                  </button>
                ))}
              </div>
            </details>
          </>
        ) : null)}

        {revealed && <><h4>Erwartete Verluste</h4>
        <div className="loss">
          <b>{plan.crew - plan.survivors.length} von {plan.crew}</b> Figuren fallen
          {' '}<span className="muted">({Math.round(plan.lossShare * 100)} %)</span>
        </div>
        <div className="muted">
          Es überleben höchstens {q.total}: {q.base} Grundkontingent, +{q.contrib} Beitrag, +{q.galaxy} Galaxie-Ergebnis.
          Mindestens die Hälfte fällt, der Kommandant überlebt immer.
        </div>

        <h4><PixelIcon name="bunker" size={20} /> Bunker ({picked.length}/{slots})</h4>
        <div className="muted">Bunkerfiguren behalten bis Level {C.bunkerCap}, alle anderen höchstens {C.levelCap}. Plätze zählen zum Kontingent.</div>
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
          <summary>Was das Finale nimmt</summary>
          <ul>
            <li>Fahrzeuge werden zerstört{plan.hangar ? ', eines bleibt im Hangar' : ''}. Baupläne bleiben, Neubau kostet 25 %.</li>
            <li>Die Kampagne ist befallen, nur Kepler-7 Gebiet 1 bleibt.</li>
            <li>Credits: höchstens {fmt(C.creditKeep)} bleiben.</li>
            <li>Der Galaxiekrieg beginnt neu ({C.enemyName} und KI besetzen die Karte, Heimatplanet bleibt).</li>
            <li>Bleibt: Kommando-Baum, Erfolge, Statistik, Ehrenmal. Gefallene ab Level {C.legendLevel} werden Ausbilder.</li>
          </ul>
        </details></>}

        <details>
          <summary>Archiv und Belohnungen</summary>
          <div className="muted">Galaxie-Ergebnis: {C.galaxyTiers[season.galaxyTier - 1] ?? 'noch keins'}. Veteranen-Saisons: {acc.veteran}. Gefallene im Ehrenmal: {acc.memorial.length}.</div>
          {(acc.titles ?? []).length > 0 && <div className="muted">Titel: {acc.titles.join(', ')}</div>}
          {(acc.cosmetics ?? []).length > 0 && <div className="muted">Kosmetik: {acc.cosmetics.map((c) => c.label).join(', ')}</div>}
          {acc.memorial.slice(0, 8).map((m, i) => (
            <div key={i} className="muted">🕯 {m.name}, {CLASSES[m.classId]?.name} Lv {m.level} ({RARITIES[m.rarity]?.name}), Saison {m.season}</div>
          ))}
        </details>
      </div>
    </Sheet>
  );
}

/** Hilfe für Späteinsteiger, nur sichtbar, wenn etwas davon gerade wirkt (eine kurze Karte). */
function CatchupCard({ game }) {
  const c = catchupSummary(game);
  const lines = [
    c.frontBonus > 0 && `💰 Frontzulage: +${Math.round(c.frontBonus * 100)} % Credits, noch ${Math.ceil(c.frontDaysLeft)} T`,
    c.archivePoints > 0 && `📜 Kriegsarchiv: ${c.archivePoints} Kommandopunkte erhalten`,
    c.mentorFloor > 0 && `🎖️ Leih-Ausbilder: ${c.mentorFloor} je Klasse`,
    c.grace && '🛡️ Schonfrist: Bei der Verheerung überlebt das volle Kontingent',
  ].filter(Boolean);
  if (!lines.length) return null;
  return (
    <div className="card">
      <b>Verstärkung für Neuankömmlinge</b>
      {lines.map((l) => <div key={l} className="muted">{l}</div>)}
    </div>
  );
}
