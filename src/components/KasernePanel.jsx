import { useState } from 'react';
import * as B from '../game/barracks.js';
import * as L from '../game/landing.js';
import { ORIGINS } from '../game/data.js';
import { fmt, fmtDuration } from './format.js';
import Sheet from './Sheet.jsx';
import { List, ListRow, PillRow, Pill } from './ui.jsx';
import '../ui-kreuzer.css';
import '../ui-kaserne.css';

/** Bild der Kompanie (handgezeichnet, public/art/h2/kompanie-<typ>.webp), sonst das Symbol. */
function Emblem({ type }) {
  const [broken, setBroken] = useState(false);
  const d = B.COMPANIES[type];
  if (broken) return <span className="kk-icon">{d.icon}</span>;
  return <img className="kk-img" src={`${import.meta.env.BASE_URL}art/h2/kompanie-${type}.webp`} alt="" onError={() => setBroken(true)} />;
}

/**
 * Kaserne (Etappe 3 Kern-Umbau): gezielt Kompanien ausbilden, je ein Landungseffekt. Handy: Kacheln,
 * Neuanwerbung und Details in Sheets, keine langen Textblöcke.
 */
export default function KasernePanel({ game, actions }) {
  const [panel, setPanel] = useState(null); // 'new' | 'co:<id>'
  const lvl = B.barracksLevel(game);
  const list = B.companies(game);
  const slots = B.slotCount(game);
  const now = game.lastTick ?? 0;
  const close = () => setPanel(null);
  const upLock = B.kaserneLock(game);
  const upCost = B.kaserneCost(game);

  if (lvl === 0) {
    return (
      <div className="kaserne">
        <p className="kz-text">Hier bildest du gezielt Kompanien aus. Jede Kompanie hat einen eigenen Effekt, der bei Landungen wirkt. Sie kämpfen unsichtbar im Hintergrund.</p>
        <button className="btn btn-primary kz-act" disabled={!B.canUpgradeKaserne(game)} onClick={actions.upgradeKaserne}>
          {upLock ?? `Kaserne bauen: 💰 ${fmt(upCost)}`}
        </button>
      </div>
    );
  }

  const co = panel?.startsWith('co:') ? list.find((c) => c.id === panel.slice(3)) : null;
  return (
    <div className="kaserne">
      <PillRow>
        <Pill icon="🎖️">Stufe {lvl}</Pill>
        <Pill icon="👥">{list.length}/{slots}</Pill>
        <Pill icon="⏳">{B.training(game).length}/{B.KASERNE.parallel[lvl]}</Pill>
      </PillRow>

      <ul className="tiles kk-grid">
        {list.map((c) => {
          const ready = B.isReady(game, c);
          return (
            <li key={c.id} className="tile kk-tile">
              <button className="kk-main" onClick={() => setPanel(`co:${c.id}`)} aria-label={`${B.companyName(c)}, Details`}>
                <Emblem type={c.type} />
                <b>{B.COMPANIES[c.type].name.replace('kompanie', '')}</b>
                <small>{ready ? `Stufe ${c.level}${c.origin ? ` · ${B.originName(c.origin)}` : ''}` : `⏳ ${fmtDuration(Math.ceil((c.readyAt - now) / 1000))}`}</small>
              </button>
            </li>
          );
        })}
        {list.length < slots && (
          <li className="tile kk-tile kk-new">
            <button className="kk-main" onClick={() => setPanel('new')} data-guide="kompanie-neu">
              <span className="kk-icon">+</span><b>Ausbilden</b><small>💰 {fmt(B.trainCost(game))}</small>
            </button>
          </li>
        )}
      </ul>

      {lvl < B.MAX_LEVEL && (
        <button className="btn kz-act" disabled={!B.canUpgradeKaserne(game)} onClick={actions.upgradeKaserne}>
          {upLock ?? `Kaserne ausbauen (Stufe ${lvl + 1}): 💰 ${fmt(upCost)}`}
        </button>
      )}
      <Carriers game={game} />
      <p className="kz-text">Ab Kaserne Stufe 2 gibt es Fraktions-Kompanien. Nur der Landungsträger (Werft, Station) nimmt Planeten ein: Lade Kompanien in ihn, ihre Effekte entscheiden die Landung.</p>

      {panel === 'new' && <NewCompany game={game} actions={actions} onClose={close} />}

      {co && (() => {
        const d = B.COMPANIES[co.type];
        const e = B.companyEffect(co);
        const ready = B.isReady(game, co);
        const lock = B.levelLock(game, co);
        const rush = B.rushCost(game, co.id);
        return (
          <Sheet title={`${d.icon} ${B.companyName(co)}`} onClose={close}>
            <Emblem type={co.type} />
            <p className="kz-text">{d.desc(e.value)}</p>
            {co.origin && <p className="kz-text">Fraktionsbonus: +{Math.round(e.counter * 100)} % gegen {B.originName(e.counterVs)}.</p>}
            {!ready && (
              <button className="btn kz-act" disabled={game.credits < rush} onClick={() => actions.rushCompany(co.id)}>
                ⏳ {fmtDuration(Math.ceil((co.readyAt - now) / 1000))} · Sofort fertig: 💰 {fmt(rush)}
              </button>
            )}
            {ready && (
              <button className="btn btn-primary kz-act" disabled={!!lock || !B.canLevel(game, co.id)} onClick={() => actions.levelCompany(co.id)}>
                {lock ?? `Stufe ${co.level + 1}: 💰 ${fmt(B.levelCost(game, co))}`}
              </button>
            )}
            {ready && <Deploy game={game} actions={actions} co={co} />}
            <button className="btn btn-ghost kz-act" onClick={() => { actions.dismissCompany(co.id); close(); }}>Entlassen</button>
          </Sheet>
        );
      })()}
    </div>
  );
}

/** Träger-Übersicht: wie voll ist welcher Landungsträger. */
function Carriers({ game }) {
  const ls = L.landers(game);
  if (!ls.length) return <p className="kz-text">Noch kein Landungsträger: In der Werft einen Stationskreuzer vom Typ „Landungsträger“ bauen.</p>;
  return (
    <PillRow>
      {ls.map((k, i) => <Pill key={k.id} icon="🛬">{`Träger ${i + 1}: ${L.aboard(game, k.id).length}/${L.capacity(game)}`}</Pill>)}
    </PillRow>
  );
}

/** Einsatz einer fertigen Kompanie: in einen Träger laden, als Garnison stationieren oder heimholen. */
function Deploy({ game, actions, co }) {
  const at = L.whereIs(game, co);
  const ls = L.landers(game);
  const targets = L.garrisonTargets(game);
  const back = at.kind !== 'home' && !L.unloadBlock(game, co.id);
  return (
    <div className="kk-deploy">
      <p className="kz-text">📍 {at.label}</p>
      {ls.length > 0 && (
        <div className="kk-origins" role="group" aria-label="In Träger laden">
          {ls.map((k, i) => {
            const lock = L.loadBlock(game, k.id, co.id);
            return <button key={k.id} className="chip" disabled={!!lock} title={lock ?? ''} onClick={() => actions.loadCompany(k.id, co.id)}>🛬 Träger {i + 1} ({L.aboard(game, k.id).length}/{L.capacity(game)})</button>;
          })}
        </div>
      )}
      {targets.length > 0 && (
        <div className="kk-origins" role="group" aria-label="Garnison">
          {targets.map((t) => {
            const lock = L.garrisonBlock(game, co.id, t.pid);
            return <button key={t.pid} className="chip" disabled={!!lock} title={lock ?? ''} onClick={() => actions.garrisonCompany(co.id, t.pid)}>🪖 {t.name}</button>;
          })}
        </div>
      )}
      {at.kind !== 'home' && <button className="btn kz-act" disabled={!back} onClick={() => actions.unloadCompany(co.id)}>Zurück in die Kaserne</button>}
    </div>
  );
}

function NewCompany({ game, actions, onClose }) {
  const [origin, setOrigin] = useState(null);
  const lvl = B.barracksLevel(game);
  const cost = B.trainCost(game, origin);
  return (
    <Sheet title="Kompanie ausbilden" onClose={onClose}>
      {lvl >= B.FACTION.open && (
        <div className="kk-origins" role="group" aria-label="Fraktion">
          <button className={`chip ${origin ? '' : 'on'}`} onClick={() => setOrigin(null)}>Reguläre</button>
          {Object.entries(ORIGINS).map(([id, o]) => (
            <button key={id} className={`chip ${origin === id ? 'on' : ''}`} onClick={() => setOrigin(id)}>{o.icon} {o.short}</button>
          ))}
        </div>
      )}
      <List>
        {B.COMPANY_IDS.map((t) => {
          const d = B.COMPANIES[t];
          const lock = B.trainLock(game, t, origin);
          return (
            <ListRow key={t} icon={d.icon} title={d.name} sub={lock ?? d.desc(d.base)}
              action={<button className="btn btn-primary" disabled={!!lock || game.credits < cost} onClick={() => { actions.trainCompany(t, origin); onClose(); }}>💰 {fmt(cost)}</button>} />
          );
        })}
      </List>
      <p className="kz-text">Ausbildung dauert {fmtDuration(B.trainTime(origin) / 1000)}</p>
    </Sheet>
  );
}
