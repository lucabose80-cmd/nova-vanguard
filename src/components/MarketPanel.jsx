import * as G from '../game/engine.js';
import { CLASSES, ORIGINS, RARITIES, SYNERGIES, SUBCLASSES, MARKET_HIRES, MARKET_REROLLS } from '../game/data.js';
import { keyName } from './SynergyPanel.jsx';
import { fmt, fmtDuration } from './format.js';
import Portrait from '../pixel/Portrait.jsx';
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
  const rr = G.rerollCost(game);
  const cap = G.rosterCapacity(game);
  const full = game.roster.length >= cap;
  const hires = G.hiresLeft(game);
  const rerolls = G.rerollsLeft(game);

  return (
    <div className="market">
      <div className="card market-head">
        <div>
          <h3>Rekrutierungsmarkt</h3>
          <p className="muted">
            Wähle gezielt aus. Der erste Platz passt immer zur Fraktion deines Trupps. Neue Kandidaten in {fmtDuration(game.market.refreshIn)}
          </p>
        </div>
        <button className="btn" disabled={game.credits < rr || rerolls <= 0} onClick={() => actions.rerollMarket()}>
          🔄 Neue Auswahl ({rerolls}/{G.marketRerolls(game)})
          <small>💰 {fmt(rr)}</small>
        </button>
      </div>
      <div className="market-limits muted">
        <span>📝 Anwerbungen diese Runde: {hires}/{MARKET_HIRES}</span>
        <span>👥 Kader: {game.roster.length}/{cap}</span>
      </div>
      {full && <p className="muted hint">Kader voll. Entlasse jemanden in der Crew (gibt auch eine Anwerbung zurück) oder erobere ein Gebiet für mehr Plätze.</p>}
      {hires <= 0 && <p className="muted hint">Kontingent dieser Runde aufgebraucht. Neue Anwerbungen in {fmtDuration(game.market.refreshIn)}.</p>}

      <ul className="offers">
        {game.market.offers.map((o, i) => {
          if (!o) return <li key={`sold-${i}`} className="card offer sold">Rekrutiert ✔</li>;
          const price = G.offerPrice(game, o);
          const hint = synergyHint(game, o);
          const block = G.buyBlock(game, i);
          const s = G.charStats(o);
          return (
            <li key={o.id} className={`card offer rarity-${o.rarity}`}>
              <div className="offer-top">
                <div className="char-icon"><Portrait classId={o.classId} /></div>
                <div className="char-info">
                  <div className="char-name">{o.name}</div>
                  <div className="char-meta">
                    <span className={`rarity-tag rarity-${o.rarity}`}>{RARITIES[o.rarity].name}</span> {CLASSES[o.classId].icon} {CLASSES[o.classId].name}
                  </div>
                  <div className="char-sub">{SUBCLASSES[o.subclassId].name}</div>
                  <div className="char-stats">
                    ⚔️ {fmt(s.atk)} · ❤️ {fmt(s.hp)}
                    {s.heal > 0 && <> · 💉 {fmt(s.heal)}</>}
                  </div>
                </div>
              </div>
              <CharTags c={o} />
              <TraitList c={o} />
              {hint && <div className={hint.good ? 'syn-hint good' : 'syn-hint'}>🔗 {hint.text}</div>}
              <button className="btn btn-primary" disabled={!!block} onClick={() => actions.buyOffer(i)}>
                {block && block !== 'Zu wenig Credits' ? block : 'Anheuern'} <small>💰 {fmt(price)}</small>
              </button>
            </li>
          );
        })}
      </ul>

      <details className="card legend">
        <summary>Alle Synergien</summary>
        <ul>
          {SYNERGIES.map((syn) => (
            <li key={syn.id}>
              <b>{syn.name}</b>{' '}
              <span className="muted">({keyName(syn)})</span>
              : {syn.tiers.map((t) => `${t.count}: ${t.text}`).join(' · ')}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
