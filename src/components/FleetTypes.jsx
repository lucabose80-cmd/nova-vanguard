// Auswahl für Kreuzer-Typen (beim Bauen und Umrüsten) und Stations-Ausrichtungen. Große Tippflächen fürs Handy.
import { CRUISER_TYPES, CRUISER_TYPE_IDS, STATION_FOCI, STATION_FOCUS_IDS } from '../game/shipData.js';
import * as F from '../game/fleet.js';
import * as FL from '../game/flotilla.js';
import { fmt } from './format.js';
import { dockedShipImage } from '../pixel/spaceScene.js';

/** Kleines Schiffsbild eines Kreuzer-Typs für die Typkacheln. */
function TypeThumb({ id }) {
  const im = dockedShipImage('capital', { level: 3, type: id === 'line' ? null : id });
  const url = im?.img?.toDataURL?.();
  return url ? <img className="type-thumb" src={url} alt="" draggable="false" /> : null;
}

/** Typkacheln. onPick(typeId); current = aktueller Typ (hervorgehoben), blockOf(typeId) = Grund, warum gesperrt (oder null). */
export function TypeTiles({ current, selected, onPick, blockOf = () => null, costLabel = null }) {
  return (
    <div className="type-tiles">
      {CRUISER_TYPE_IDS.map((id) => {
        const t = CRUISER_TYPES[id];
        const block = id === current ? null : blockOf(id);
        return (
          <button key={id} className={`type-tile ${selected === id || current === id ? 'on' : ''}`} disabled={!!block || id === current} onClick={() => onPick?.(id)}>
            <TypeThumb id={id} />
            <b>{t.icon} {t.name}{id === current ? ' (aktuell)' : ''}</b>
            <span className="type-pro">＋ {t.pro}</span>
            <span className="type-con">－ {t.con}</span>
            {block && id !== current && <span className="muted">🔒 {block}</span>}
            {!block && costLabel && id !== current && <small>{costLabel}</small>}
          </button>
        );
      })}
    </div>
  );
}

/** Kreuzer-Typ eines Kreuzers umrüsten (eingeklappt, kostet Credits). */
export function RetypeRow({ game, actions, k, plain = false }) {
  const cur = FL.cruiserType(k);
  const cost = F.retypeCost(game, k.id);
  const Wrap = plain ? 'div' : 'details';
  return (
    <Wrap className="fleet-move">
      {!plain && <summary>{CRUISER_TYPES[cur].icon} Typ: {CRUISER_TYPES[cur].name} <span className="muted">· umrüsten (teuer)</span></summary>}
      <TypeTiles
        current={cur}
        onPick={(id) => { if (F.canRetype(game, k.id, id)) actions.retypeCruiser(k.id, id); }}
        blockOf={(id) => F.retypeBlock(game, k.id, id) ?? (game.credits < cost ? `Zu wenig Credits (💰 ${fmt(cost)})` : null)}
        costLabel={`💰 ${fmt(cost)}`}
      />
    </Wrap>
  );
}

/** Stations-Ausrichtung wählen (Werft, Festung, Kommandoposten). */
export function FocusPicker({ game, actions, plain = false }) {
  const cur = F.stationFocusId(game);
  const cost = F.refocusCost(game);
  const Wrap = plain ? 'div' : 'details';
  return (
    <Wrap className="fleet-move">
      {!plain && <summary>{STATION_FOCI[cur].icon} Ausrichtung: {STATION_FOCI[cur].name} <span className="muted">· umrüsten (teuer)</span></summary>}
      <div className="type-tiles">
        {STATION_FOCUS_IDS.map((id) => {
          const f = STATION_FOCI[id];
          const block = id === cur ? null : F.refocusBlock(game, id) ?? (game.credits < cost ? `Zu wenig Credits (💰 ${fmt(cost)})` : null);
          return (
            <button key={id} className={`type-tile ${id === cur ? 'on' : ''}`} disabled={id === cur || !!block} onClick={() => actions.refocusStation(id)}>
              <b>{f.icon} {f.name}{id === cur ? ' (aktuell)' : ''}</b>
              <span className="type-pro">＋ {f.pro}</span>
              <span className="type-con">－ {f.con}</span>
              {block && id !== cur && <span className="muted">🔒 {block}</span>}
              {!block && id !== cur && <small>💰 {fmt(cost)}</small>}
            </button>
          );
        })}
      </div>
    </Wrap>
  );
}
