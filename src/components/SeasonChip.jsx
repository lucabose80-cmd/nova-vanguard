import { useState } from 'react';
import { homeName } from '../game/startWorld.js';
import { createPortal } from 'react-dom';
import Sheet from './Sheet.jsx';
import PixelIcon from './PixelIcon.jsx';
import { getRig } from '../pixel/rig/rig.js';
import '../pixel/rig/purge.js';
import '../pixel/rig/devourer.js';
import * as S from '../game/season.js';
import { catchupSummary } from '../game/catchup.js';
import * as ST from '../game/story.js';
import { CLASSES, RARITIES } from '../game/data.js';
import { fmt } from './format.js';
import { AnnalsButton } from './Annals.jsx';

const DAY = 864e5;
const left = (ms) => (ms >= DAY ? `${Math.ceil(ms / DAY)} T` : ms >= 3600e3 ? `${Math.ceil(ms / 3600e3)} Std` : `${Math.max(1, Math.ceil(ms / 60e3))} Min`);

/** Schlanker Saison-Chip in der Kopfzeile; Details im Sheet (Handy: eine Zeile, Rest auf Tippen). */
export default function SeasonChip({ game, actions }) {
  const [open, setOpen] = useState(false);
  const ph = S.phaseAt(game);
  const report = S.getSeason(game).report;
  const unread = ST.storyUnread(game);
  const cls = ph.id === 'purge' ? 'alarm' : ph.id === 'omens' ? 'warn' : '';
  return (
    <>
      <button className={`season-chip ${cls} ${unread ? 'unread' : ''}`} onClick={() => { setOpen(true); actions.markStoryRead?.(); }} title={unread ? 'Neues Kapitel der Chronik' : 'Saison und Ereignis'}>
        {report ? <><PixelIcon name="memorial" size={16} /> Rückblick</> : S.EVENT_PHASES.includes(ph.id) ? <><PixelIcon name="emblem" size={16} /> {left(ph.id === 'purge' ? ph.seasonLeft : ph.left)}</> : <>{ph.id === 'calm' ? '📡' : '🚩'} {ST.yearOf(S.getSeason(game).id)} NZ</>}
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
  const revealed = S.EVENT_PHASES.includes(ph.id);
  const donations = [0.01, 0.1, 0.5].map((f) => Math.floor(game.credits * f));
  const ch = ST.chapter(game, now);
  const title = revealed ? `${ST.eventTitle(season.id, season.devKind)}: ${ph.label}` : `Jahr ${ST.yearOf(season.id)} NZ: ${ph.label}`;

  return (
    <Sheet title={title} onClose={onClose}>
      <div className="season-sheet">
        {revealed && <div className={`season-banner ${ph.id}`}>
          <PixelIcon name="emblem" size={44} />
          <div>
            <b>{ph.icon} {ph.label}</b>
            <div className="muted">{ST.kindOf(season.id, season.devKind).tagline}</div>
          </div>
          <PixelIcon name="nest" size={44} className="nest" />
        </div>}
        {report && (
          <div className="card">
            <b><PixelIcon name="memorial" size={18} /> Rückblick: {report.eventName} (Saison {report.seasonId})</b>
            <p>
              {report.fallen} von {report.crew} {report.company ? 'Kompanien' : 'Figuren'} sind gefallen, {report.kept} haben überlebt
              {report.bunkered > 0 ? ` (${report.bunkered} im Bunker)` : ''}. Die Gefallenen stehen im Ehrenmal.
              {report.hangar ? ' Ein Fahrzeug ist im Hangar geblieben.' : ' Alle Fahrzeuge sind zerstört, die Baupläne bleiben (Neubau 25 %).'}
              {' '}Die Kampagne ist befallen, nur {homeName()} Gebiet 1 hält. Dein Wiederaufbau-Bonus läuft einige Tage.
            </p>
            <p>
              Dein Beitrag: {Math.floor(report.points)} Punkte (Stufe {report.tier}), Galaxie-Ergebnis: {C.galaxyTiers[report.galaxyTier - 1] ?? 'keins'}.
              {report.title ? ` Titel: „${report.title}“.` : ''}
              {report.cosmetics?.length ? ` Kosmetik: ${report.cosmetics.join(', ')}.` : ''}
              {report.commandPoints ? ` +${report.commandPoints} Kommandopunkte.` : ''}
            </p>
            {report.collapse && (
              <p>
                💥 Sternbruch:{' '}
                {report.collapse.shattered && `${report.collapse.shattered.name} ist ${report.collapse.shattered.kind === 'core' ? 'zu einem Kollapskern implodiert' : 'zu einem Trümmergürtel zerbrochen'}. `}
                {report.collapse.more?.length > 0 && `Weitere Brüche: ${report.collapse.more.map((m) => m.name).join(', ')}. `}
                {report.collapse.condensed && `Aus ${report.collapse.condensed.from} wurde die junge Welt ${report.collapse.condensed.to}. `}
                {report.collapse.born && `In der ${report.collapse.born.cloud} ist ${report.collapse.born.name} entstanden. `}
                Junge Welten bringen mehr Bonus, Trümmer viel Beute.
              </p>
            )}
            {report.galaxyVanished?.length > 0 && (
              <p>🌌 Weniger Piloten im Krieg: Der Sternbruch hat {report.galaxyVanished.join(', ')} aus der Karte gerissen. Die Galaxie ist kleiner geworden.</p>
            )}
            {report.galaxyGrown?.length > 0 && (
              <p>🌠 Neue Piloten sind eingetroffen: {report.galaxyGrown.join(', ')} {report.galaxyGrown.length > 1 ? 'sind' : 'ist'} aufgetaucht. Die Galaxie ist gewachsen.</p>
            )}
            {(report.grace || report.archive > 0) && (
              <p className="muted">
                {report.grace ? 'Schonfrist: Du warst erst kurz dabei, deine Überlebenden behalten ihr Level. ' : ''}
                {report.archive > 0 ? `Kriegsarchiv: +${report.archive} Kommandopunkte.` : ''}
              </p>
            )}
          </div>
        )}
        <CatchupCard game={game} />

        <div className="card story-card">
          <div className="muted story-date">📜 {ch.date}</div>
          <p>{ch.text}</p>
          {ch.rule && <div className="story-rule">⚙️ {ch.rule}</div>}
          <div className="muted">{ST.sitrep(game, now)}</div>
        </div>
        {revealed && <><div className="phases">
          {C.phases.filter((p) => S.EVENT_PHASES.includes(p.id) || p.id === 'reconquest').map((p) => (
            <span key={p.id} className={p.id === ph.id ? 'now' : ''}>{p.icon} {p.label}</span>
          ))}
        </div>
        <div className="muted">
          {ph.index === C.phases.length - 1 ? `${C.enemyName} greifen an. ` : `Nächste Phase in ${left(ph.left)}. `}
          Die Invasion endet in {left(ph.seasonLeft)}.
        </div>
        {ph.id === 'purge' && <div className="muted">⚠️ In der Invasion ruhen alle Kämpfe zwischen Spielern. Alle stehen gegen {C.enemyName}.</div>}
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
            {!last && wave.ok && <Foes ids={S.waveLineup(wave.n, C)} />}
            <div className="dev-row">
              <button className="chip" disabled={daily.scouted} onClick={actions.scout}>📡 Funkdienst {daily.scouted ? '✓' : `+${C.defense.scoutPoints * S.focusMult(C, 'scout')}`}</button>
              {donations.map((a, i) => (
                <button key={i} className="chip" disabled={a <= 0 || daily.donated >= C.defense.donateCap} onClick={() => actions.donate(a)}>
                  💰 {['1 %', '10 %', '50 %'][i]} <small>+{Math.round(S.donationPoints(game, a) * S.focusMult(C, 'donate') * 10) / 10}</small>
                </button>
              ))}
            </div>
            <div className="muted">Spenden zählen mit der Wurzel, heute {Math.round(daily.donated)}/{C.defense.donateCap}.</div>
            <details open>
              <summary>Bastion besetzen ({bastion.length}/{C.defense.bastionSlots}, {Math.round(C.defense.bastionRate * S.focusMult(C, 'bastion') * 10) / 10} Punkte/Std je Figur, auch offline)</summary>
              <div className="bunker-list">
                {S.unitsOf(game).map((c) => (
                  <button key={c.id} className={`chip ${bastion.includes(c.id) ? 'on' : ''}`} disabled={!bastion.includes(c.id) && bastion.length >= C.defense.bastionSlots} onClick={() => actions.toggleBastion(c.id)}>
                    {c.company ? '' : CLASSES[c.classId]?.icon ?? ''} {c.name} · Lv {c.level}
                  </button>
                ))}
              </div>
            </details>
          </>
        ) : null)}

        {revealed && <><h4>Erwartete Verluste</h4>
        <div className="loss">
          <b>{plan.crew - plan.survivors.length} von {plan.crew}</b> {plan.company ? 'Kompanien' : 'Figuren'} fallen
          {' '}<span className="muted">({Math.round(plan.lossShare * 100)} %)</span>
        </div>
        <div className="muted">
          Es überleben höchstens {q.total}: {q.base} Grundkontingent, +{q.contrib} Beitrag, +{q.galaxy} Galaxie-Ergebnis{q.shield ? `, +${q.shield} Bollwerk` : ''}.
          Mindestens die Hälfte fällt, der Kommandant überlebt immer.
        </div>
        {(() => {
          const sh = S.systemShield(game);
          const cs = C.systemShield ?? S.SEASON.systemShield;
          return (
            <div className="muted">
              🛡️ Bollwerk: {sh.n > 0
                ? `${sh.n} gehaltene${sh.n === 1 ? 's System' : ' Systeme'}: Wellen-Siegchance +${Math.round(sh.waveChance * 100)} %, Bastion +${Math.round((sh.bastion - 1) * 100)} %, +${sh.survivors} Überlebende.`
                : `Halte ein ganzes System (Systembonus), dann hilft es gegen die Invasion: je System Wellen +${Math.round(cs.waveChance * 100)} %, Bastion +${Math.round(cs.bastion * 100)} %, dazu +${cs.survivors} Überlebende.`}
            </div>
          );
        })()}
        {season.quake && <div className="muted">💥 Kettenreaktion: {season.quake.lost} deiner Stellungen im eingebrochenen System sind verloren, der Systembonus dort ist bis zum Saisonende weg.</div>}

        <h4><PixelIcon name="bunker" size={20} /> Bunker ({picked.length}/{slots})</h4>
        <div className="muted">Bunkerfiguren behalten bis Level {C.bunkerCap}, alle anderen höchstens {C.levelCap}. Plätze zählen zum Kontingent.</div>
        <div className="bunker-list">
          {S.unitsOf(game).map((c) => {
            const on = picked.includes(c.id);
            const sure = plan.survivors.includes(c.id);
            return (
              <button key={c.id} className={`chip ${on ? 'on' : ''}`} disabled={!on && picked.length >= slots} onClick={() => actions.toggleBunker(c.id)}
                title={sure ? 'überlebt' : 'fällt'}>
                {c.company ? '' : CLASSES[c.classId]?.icon ?? ''} {c.name} · Lv {c.level} {sure ? '✓' : '✕'}
              </button>
            );
          })}
        </div>

        <details>
          <summary>Was die Invasion nimmt</summary>
          <ul>
            <li>Fahrzeuge werden zerstört{plan.hangar ? ', eines bleibt im Hangar' : ''}. Baupläne bleiben, Neubau kostet 25 %.</li>
            <li>Die Kampagne ist befallen, nur {homeName()} Gebiet 1 bleibt.</li>
            <li>Credits: höchstens {fmt(C.creditKeep)} bleiben.</li>
            <li>Der Galaxiekrieg beginnt neu ({C.enemyName} und KI besetzen die Karte, Heimatplanet bleibt).</li>
            <li>Bleibt: Kommando-Baum, Erfolge, Statistik, Ehrenmal. Gefallene ab Level {C.legendLevel} werden Ausbilder.</li>
          </ul>
        </details></>}

        <AnnalsButton game={game} actions={actions} className="btn btn-wide" />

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
