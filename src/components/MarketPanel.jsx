import { useState } from 'react';
import Sheet from './Sheet.jsx';
import * as G from '../game/engine.js';
import { CLASSES, ORIGINS, RARITIES, SYNERGIES, SUBCLASSES, MARKET_HIRES, MARKET_REROLLS } from '../game/data.js';
import { keyName } from './SynergyPanel.jsx';
import { fmt, fmtDuration } from './format.js';
import Portrait from '../pixel/Portrait.jsx';
import { characterBio, FACTION_LORE } from '../game/lore.js';

function OfferBio({ c }) {
  const bio = characterBio(c);
  const fl = FACTION_LORE[c.origin];
  return <div className="offer-bio">„{bio.quote}“ · {bio.rank} aus {bio.world}{fl ? ` · ${fl.plus}` : ''}</div>;
}
import CharTags, { TraitList } from './CharTags.jsx';

/** Welche Synergie würde dieser Kandidat im aktuellen Team aktivieren oder verstärken? */
function synergyHint(game, offer) {
  const members = G.teamMembers(game);
  const before = G.synergyStatus(members);
  const after = G.synergyStatus([...members, offer]);
  const gains = after.filter((s, i) => s.tier > before[i].tier).map((s) => s.name);
  if (gains.length) return { good: true, text: `Mit Team: ${gains.join(', ')}` };
  const partners = members.filter((c) => c.origin === offer.origin).length;
  if (partners > 0) return { good: false, text: `${partners}× ${ORIGINS[offer.origin].short} im Team` };
  if (!G.canJoinTeam(game, offer) && G.isFlying(offer)) return { good: false, text: 'Luftplatz schon belegt' };
  return null;
}

export default function MarketPanel({ game, actions }) {
  const [detail, setDetail] = useState(null); // Index des Angebots
  const [legend, setLegend] = useState(false);
  const rr = G.rerollCost(game);
  const cap = G.rosterCapacity(game);
  const full = game.roster.length >= cap;
  const hires = G.hiresLeft(game);
  const rerolls = G.rerollsLeft(game);
  const offer = detail != null ? game.market.offers[detail] : null;

  const buyBtn = (i, o) => {
    const block = G.buyBlock(game, i);
    return (
      <button className="btn btn-primary tile-up" disabled={!!block} onClick={() => actions.buyOffer(i)} title={block || 'Anheuern'}>
        {block && block !== 'Zu wenig Credits' ? '🚫' : '➕'} <small>💰{fmt(G.offerPrice(game, o))}</small>
      </button>
    );
  };

  return (
    <div className="market">
      <div className="crew-bar">
        <span className="chip-info" title="Anwerbungen diese Runde">📝 {hires}/{MARKET_HIRES}</span>
        <span className={`chip-info ${full ? 'warn' : ''}`} title="Kader">👥 {game.roster.length}/{cap}</span>
        <span className="chip-info" title="Neue Kandidaten in">⏱ {fmtDuration(game.market.refreshIn)}</span>
        <button className="btn chip" disabled={game.credits < rr || rerolls <= 0} onClick={() => actions.rerollMarket()} aria-label="Neue Auswahl">
          🔄 <b>{rerolls}</b> <small>💰{fmt(rr)}</small>
        </button>
        <button className="btn chip" onClick={() => setLegend(true)} aria-label="Alle Synergien">ℹ️</button>
      </div>
      {(full || hires <= 0) && (
        <p className="note">{full ? '👥 Kader voll' : `📝 Kontingent leer, neu in ${fmtDuration(game.market.refreshIn)}`}</p>
      )}

      <ul className="tiles">
        {game.market.offers.map((o, i) => {
          if (!o) return <li key={`sold-${i}`} className="tile sold">✔</li>;
          const hint = synergyHint(game, o);
          const s = G.charStats(o);
          return (
            <li key={o.id} className={`tile rarity-${o.rarity} ${hint?.good ? 'syn-good' : ''}`}>
              <button className="tile-main" onClick={() => setDetail(i)} aria-label={`Details ${o.name}`}>
                <span className="tile-portrait"><Portrait c={o} /></span>
                <span className="tile-badge">{hint?.good ? '🔗' : ''}{G.isFlying(o) ? '✈️' : ''}</span>
                <span className="tile-name">{CLASSES[o.classId].icon} {o.name}</span>
                <span className="tile-stat">⚔️{fmt(s.atk)} ❤️{fmt(s.hp)}</span>
              </button>
              {buyBtn(i, o)}
            </li>
          );
        })}
      </ul>

      {offer && (
        <Sheet title={offer.name} onClose={() => setDetail(null)}>
          <div className="offer-detail">
            <div className="offer-top">
              <div className="char-icon"><Portrait c={offer} /></div>
              <div className="char-info">
                <div className="char-meta">
                  <span className={`rarity-tag rarity-${offer.rarity}`}>{RARITIES[offer.rarity].name}</span> {CLASSES[offer.classId].icon} {CLASSES[offer.classId].name}
                </div>
                <div className="char-sub">{SUBCLASSES[offer.subclassId].name}</div>
              </div>
            </div>
            <CharTags c={offer} />
            <OfferBio c={offer} />
            <TraitList c={offer} />
            {synergyHint(game, offer) && <div className="syn-hint">🔗 {synergyHint(game, offer).text}</div>}
            {G.buyBlock(game, detail) && <div className="syn-hint">🚫 {G.buyBlock(game, detail)}</div>}
            <button
              className="btn btn-primary sheet-cta"
              disabled={!!G.buyBlock(game, detail)}
              onClick={() => { actions.buyOffer(detail); setDetail(null); }}
            >
              Anheuern <small>💰 {fmt(G.offerPrice(game, offer))}</small>
            </button>
          </div>
        </Sheet>
      )}

      {legend && (
        <Sheet title="Synergien" onClose={() => setLegend(false)}>
          <p className="muted">Der erste Platz passt immer zur Fraktion deines Trupps. 🔗 = aktiviert eine Synergie.</p>
          <ul className="legend-list">
            {SYNERGIES.map((syn) => (
              <li key={syn.id}>
                <b>{syn.name}</b> <span className="muted">({keyName(syn)})</span>
                <br />
                <small>{syn.tiers.map((t) => `${t.count}: ${t.text}`).join(' · ')}</small>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </div>
  );
}
