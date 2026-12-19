import { useState } from 'react';
import { garrison as LGarrison } from '../../game/landing.js';
import CompanyGarrison from '../CompanyGarrison.jsx';
import * as G from '../../game/engine.js';
import { ENEMY_TYPES, WORLD, ZONES_PER_REGION } from '../../game/data.js';
import { getBiome } from '../../pixel/biomes.js';
import { liberation } from './mapLayout.js';
import PlanetGlobe from './PlanetGlobe.jsx';
import { BASE_TIERS, baseLevel, nextTierHint } from '../../game/base.js';
import { baseIconName } from '../../pixel/icons.js';
import { lookOf } from '../../game/world.js';
import * as O from '../../game/occupation.js';
import * as OR from '../../game/occupationRaid.js';
import { Pill, PillRow } from '../ui.jsx';
import * as W from '../../game/war.js';
import { WAR } from '../../game/warData.js';
import { CLASSES } from '../../game/data.js';
import { fmtDuration } from '../format.js';

/** Befreiung aller Gebiete eines Planeten (0..1 je Gebiet). */
export function regionLiberation(game, planetId, regionId) {
  const waves = G.zoneInfo(planetId, regionId, 1).waves;
  return liberation((i) => G.zoneProgress(game, G.zoneKey(planetId, regionId, i)), waves);
}

/** Weltkarte: der Planet als Kugel aus Sektoren, aufgeteilt in seine Gebiete. */
export default function PlanetMap({ game, planetId, wide, onOpen, actions }) {
  const planet = WORLD.find((p) => p.id === planetId);
  const loc = game.location;
  const [sel, setSel] = useState(loc.planet === planetId ? loc.region : planet.regions[0].id);

  const status = planet.regions.map((r) => {
    const lock = G.regionLock(game, planetId, r.id);
    const lib = regionLiberation(game, planetId, r.id);
    const done = G.regionCleared(game, planetId, r.id);
    const cleared = Array.from({ length: ZONES_PER_REGION }, (_, i) => G.zoneProgress(game, G.zoneKey(planetId, r.id, i + 1)).cleared).filter(Boolean).length;
    return { r, lock, lib: done ? 1 : lib, done, cleared, biome: getBiome(r.id, planetId) };
  });
  const byId = Object.fromEntries(status.map((s) => [s.r.id, s]));
  const total = status.reduce((t, s) => t + s.lib, 0) / status.length;
  const held = status.filter((s) => s.done).length;
  const cur = byId[sel];
  // Basis steht auf dem Planeten, auf dem der Trupp ist: im ersten Gebiet (Landeplatz)
  const tierIdx = baseLevel(game, planet);
  const tier = BASE_TIERS[tierIdx];
  const hasBase = loc.planet === planetId;
  const markers = [];
  if (hasBase) markers.push({ key: 'base', region: planet.regions[0].id, dlat: -15, dlon: 0, icon: tier.icon, sprite: baseIconName(tierIdx), tag: tier.name.toUpperCase(), big: true, title: `${tier.name}`, color: '#3ee0ff' });
  status.forEach((s) => {
    if (s.done) markers.push({ key: `held-${s.r.id}`, region: s.r.id, dlat: 14, dlon: -12, icon: '🚩', title: `${s.r.name} gehalten` });
    else if (!s.lock) markers.push({ key: `boss-${s.r.id}`, region: s.r.id, dlat: 14, dlon: 12, icon: s.r.boss.icon, title: `Gebietsboss ${s.r.boss.name}` });
  });

  return (
    <div className={`planet-map ${wide ? 'wide' : ''}`}>
      {O.campaignCleared(game, planetId) && <OccupationHead game={game} planet={planet} />}
      {!O.campaignCleared(game, planetId) && <div className="rm-head">
        <div>
          <div className="rm-title">
            {planet.icon} {planet.name}
          </div>
          <div className="muted">
            {held}/{planet.regions.length} Gebiete gehalten{G.planetCleared(game, planetId) ? ' · Planet erobert' : ''}
          </div>
        </div>
        <div className="rm-lib">
          <b>{Math.floor(total * 100)} %</b>
          <span>befreit</span>
        </div>
      </div>}
      {!O.campaignCleared(game, planetId) && <div className="lib-bar"><i style={{ width: `${total * 100}%` }} /></div>}
      {hasBase && (
        <div className="muted pg-hint">
          {tier.icon} {tier.name} im Gebiet {planet.regions[0].name}
          {nextTierHint(game) ? ` · ${nextTierHint(game)}` : ''}
        </div>
      )}

      <div className="rm-layout">
        <div className="rm-svgwrap pm-wrap">
          <PlanetGlobe
            seedId={planetId}
            look={lookOf(planetId)}
            aria={`Weltkarte ${planet.name}`}
            selected={sel}
            onSelect={setSel}
            regions={status.map((s) => ({
              id: s.r.id,
              name: s.r.name,
              short: s.r.name,
              base: s.biome.ground.top,
              lib: s.lib,
              locked: !!s.lock,
              done: s.done,
              label: s.lock ? 'gesperrt' : `${Math.floor(s.lib * 100)} % befreit`,
              here: loc.planet === planetId && loc.region === s.r.id,
            }))}
            markers={markers}
          />
          <div className="muted pg-hint">↔ Wischen dreht den Planeten · Tippen wählt ein Gebiet</div>
        </div>

        {O.campaignCleared(game, planetId) && (
          <div className="rm-info card occ-card">
            <Occupation game={game} planet={planet} actions={actions} />
            {cur && (
              <button className="btn btn-ghost rm-go" onClick={() => onOpen(cur.r.id)}>
                🗺️ Gebietskarte: {cur.r.name}
              </button>
            )}
          </div>
        )}
        {cur && !O.campaignCleared(game, planetId) && (
          <div className="rm-info card">
            <div className="rm-info-head">
              <span className={`rm-badge ${cur.lock ? 'locked' : cur.done ? 'cleared' : 'open'}`}>
                {cur.lock ? 'Gesperrt' : cur.done ? 'Gehalten' : 'Umkämpft'}
              </span>
              <b>{cur.r.name}</b>
            </div>
            {cur.lock && <p className="muted">🔒 {cur.lock}</p>}
            <dl className="rm-stats">
              <div>
                <dt>Zonen befreit</dt>
                <dd>
                  {cur.cleared}/{ZONES_PER_REGION}
                </dd>
              </div>
              <div>
                <dt>Gebietsboss</dt>
                <dd>
                  {cur.r.boss.icon} {cur.r.boss.name}
                </dd>
              </div>
            </dl>
            <p className="muted">Gegner: {cur.r.sections.map((x) => ENEMY_TYPES[x.enemy]?.icon).join(' ')}</p>
            <button className="btn btn-primary rm-go" onClick={() => onOpen(cur.r.id)}>
              🗺️ Gebietskarte öffnen
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/** Kopf nach der Eroberung: statt Zonen-Fortschritt der Besatzungsstatus. */
function OccupationHead({ game, planet }) {
  const unmanned = O.isUnmanned(game, planet.id);
  return (
    <div className="rm-head">
      <div>
        <div className="rm-title">
          {planet.icon} {planet.name}
        </div>
        <div className="muted">{unmanned ? '⚠️ Erobert, aber unbesetzt' : '🏰 Erobert und besetzt'}</div>
      </div>
      <div className="rm-lib">
        <b>{Math.round(O.occFill(game, planet.id) * 100)} %</b>
        <span>besetzt</span>
      </div>
    </div>
  );
}

/** Bedrohung durch Ereignisse: Anflugwarnung mit Alarm, Hinweis bei schwacher Besatzung, Plünderung. */
function OccThreat({ game, pid, actions }) {
  const inc = OR.occIncoming(game);
  const here = inc && inc.pid === pid ? inc : null;
  const raid = OR.getOccRaid(game);
  const pv = here ? OR.occPreview(game, here) : null;
  const left = here ? Math.max(0, here.arrive - raid.t) : 0;
  const total = here ? Math.max(1, here.arrive - here.from) : 1;
  const weak = OR.isWeak(game, pid);
  const hurt = OR.isHurt(game, pid);
  const last = raid.history.find((h) => h.pid === pid);
  return (
    <div className={`fleet-card ${here ? 'war-op war-op-alert' : ''}`}>
      {here && (
        <>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span>🚨 {here.icon} {here.name} greifen an</span>
            <span className="muted">{fmtDuration(left)}</span>
          </div>
          <div className="bar bar-wave"><div className="bar-fill" style={{ width: `${Math.round((1 - left / total) * 100)}%`, background: 'var(--danger, #e55)' }} /></div>
          <div className="muted">
            {pv.posts === 0 ? 'Niemand hält den Planeten. ' : `${pv.posts} Posten halten. `}
            Haltechance ca. {Math.round(pv.hold * 100)} %. Teile jetzt Kader als Garnison ein, das hilft sofort.
          </div>
          <button className="btn" disabled={here.alarm} onClick={actions.occAlarm}>{here.alarm ? '📯 Alarm gegeben' : '📯 Alarm (Garnison +30 %)'}</button>
        </>
      )}
      {!here && (
        <PillRow>
          {hurt && <Pill icon="💥" tone="alert">Geplündert, Bonus ruht {fmtDuration(OR.hurtLeft(game, pid))}</Pill>}
          {!hurt && weak && <Pill icon="⚠️" tone="alert">Ungeschützt: ab {OR.OCC_RAID.safePosts} Posten sicher vor Überfällen</Pill>}
          {!hurt && !weak && <Pill icon="🛡️" tone="good">Sicher vor Überfällen</Pill>}
        </PillRow>
      )}
      {!here && last && <div className="muted">Zuletzt: {last.held ? '✅ abgewehrt' : '💥 geplündert'} ({last.name})</div>}
    </div>
  );
}

/** Besatzung: Garnison aus dem Kader, Bonus, Opfern für Punkte. */
function Occupation({ game, planet, actions }) {
  const [confirm, setConfirm] = useState(false);
  const pid = planet.id;
  const garrison = game.flagship ? LGarrison(game, pid) : W.garrisonOf(game, pid);
  const bonus = O.OCC_BONUS[pid] ?? {};
  const f = O.occFactor(game, pid);
  const pts = O.sacrificePoints(game, pid);
  const held = O.heldSeconds(game, pid);
  const fmtB = (k, v) => `+${Math.round(v * 100)} % ${{ credits: 'Credits', hpPct: 'Leben' }[k] ?? k}`;
  return (
    <div className="garrison">
      <OccThreat game={game} pid={pid} actions={actions} />
      <h4>
        🏰 Garnison <span className="muted">{garrison.length}/{WAR.garrisonSize}</span>
      </h4>
      <p className="muted">
        {Object.entries(bonus).map(([k, v]) => fmtB(k, v)).join(', ')}
        {f > 0 ? ` · aktiv: ${Math.round(f * 100)} %` : ' · erst mit Garnison aktiv'}
        {held > 0 ? ` · gehalten ${fmtDuration(held)}` : ''}
      </p>
      <div className="garrison-chips">
        {game.flagship ? <CompanyGarrison game={game} pid={pid} actions={actions} /> : <>{game.roster.filter((c) => !game.team.includes(c.id)).map((c) => {
          const here = garrison.includes(c.id);
          const elsewhere = !here && W.isGarrisoned(game, c.id);
          return (
            <button key={c.id} className={`chip ${here ? 'on' : ''}`} disabled={elsewhere || (!here && garrison.length >= WAR.garrisonSize)} onClick={() => actions.toggleGarrison(pid, c.id)}>
              {CLASSES[c.classId]?.icon} {c.name} <small>Lv. {c.level}</small>
            </button>
          );
        })}
        {game.roster.length === game.team.length && <span className="muted">Alle Kader sind im Einsatzteam.</span>}</>}
      </div>
      {O.canSacrifice(game, pid) ? (
        <div className="abandon">
          {!confirm ? (
            <button className="btn btn-small btn-danger" onClick={() => setConfirm(true)}>🔥 Planet opfern: +{pts} ⭐</button>
          ) : (
            <div className="row">
              <span className="muted">Alle Gebiete gehen zurück, Garnison wird frei.</span>
              <button className="btn btn-small btn-danger" onClick={() => { actions.sacrificePlanet(pid); setConfirm(false); }}>Opfern</button>
              <button className="btn btn-small btn-ghost" onClick={() => setConfirm(false)}>Nein</button>
            </div>
          )}
          <div className="muted">Punkte erst nach {WAR.minHoldHours} Std. Besatzung, mehr je länger gehalten. Wiederholung halbiert.</div>
        </div>
      ) : (
        <div className="muted">Heimatwelt: kann nicht geopfert werden.</div>
      )}
    </div>
  );
}
